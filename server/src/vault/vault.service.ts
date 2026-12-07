import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CliRunner } from '../aws/cli-runner.js';
import { type Identity, type Secrets, providerOf } from '../aws/types.js';
import { MIN_PASSWORD, accountInputError } from './dto/validation.js';
import { VaultRepository } from './repositories/vault.repository.js';
import type {
  AddAccountInput,
  StoredAccount,
  UpdateAccountInput,
  VaultContents,
  VaultEvent,
  VaultState,
} from './types/vault.types.js';
import {
  DEFAULT_KDF,
  type KdfParams,
  decryptSecrets,
  encryptSecrets,
} from './lib/vault-crypto.js';
import { toServiceError } from '../common/errors/to-service-error.js';

export type { VaultState } from './types/vault.types.js';

export const TEMP_KEY_MESSAGE =
  'Temporary credentials are not supported. Use a permanent IAM user access key.';

type Listener = (event: VaultEvent) => void | Promise<void>;

const toSecrets = (a: StoredAccount): Secrets => ({
  ...(a.provider === 'azure'
    ? { provider: a.provider, tenantId: a.tenantId, subscriptionId: a.subscriptionId }
    : {}),
  accessKeyId: a.accessKeyId,
  secretAccessKey: a.secretAccessKey,
  region: a.region,
  ...(a.endpointUrl ? { endpointUrl: a.endpointUrl } : {}),
});

// vaults written before multi-account support held one Secrets object
const migrate = (raw: unknown): VaultContents => {
  const value = raw as Partial<VaultContents> & Partial<Secrets>;
  if (value.version === 2 && Array.isArray(value.accounts)) {
    return value as VaultContents;
  }
  const id = randomUUID();
  return {
    version: 2,
    activeAccountId: id,
    accounts: [
      {
        id,
        name: 'Default',
        accessKeyId: value.accessKeyId ?? '',
        secretAccessKey: value.secretAccessKey ?? '',
        region: value.region ?? 'us-east-1',
      },
    ],
  };
};

@Injectable()
export class VaultService {
  private contents: VaultContents | null = null;
  private passwordInMemory: string | null = null;
  private readonly identities = new Map<string, Identity | null>();
  private readonly listeners: Listener[] = [];
  kdf: KdfParams = DEFAULT_KDF;

  constructor(
    private readonly repository: VaultRepository,
    private readonly cli: CliRunner,
  ) {}

  state(): VaultState {
    if (this.contents) {
      return 'unlocked';
    }
    return this.repository.exists() ? 'locked' : 'setup';
  }

  onChange(cb: Listener): void {
    this.listeners.push(cb);
  }

  private async notify(event: VaultEvent): Promise<void> {
    for (const cb of this.listeners) {
      try {
        await cb(event);
      } catch {
        continue;
      }
    }
  }

  private unlocked(): VaultContents {
    if (!this.contents) {
      throw new Error('Vault is locked');
    }
    return this.contents;
  }

  accounts(): StoredAccount[] {
    return this.contents?.accounts ?? [];
  }

  activeAccountId(): string | null {
    return this.contents?.activeAccountId ?? null;
  }

  account(id: string): StoredAccount {
    const account = this.unlocked().accounts.find((a) => a.id === id);
    if (!account) {
      throw new NotFoundException({ error: 'Account not found' });
    }
    return account;
  }

  activeAccount(): StoredAccount {
    return this.account(this.unlocked().activeAccountId);
  }

  secrets(): Secrets {
    return toSecrets(this.activeAccount());
  }

  secretsFor(accountId: string): Secrets {
    return toSecrets(this.account(accountId));
  }

  maybeSecrets(): Secrets | null {
    return this.contents && this.hasAccounts() ? this.secrets() : null;
  }

  identity(): Identity | null {
    return this.contents?.activeAccountId
      ? (this.identities.get(this.contents.activeAccountId) ?? null)
      : null;
  }

  identityFor(accountId: string): Identity | null {
    return this.identities.get(accountId) ?? null;
  }

  private async validateAzure(secrets: Secrets): Promise<Identity> {
    const res = await this.cli.run(
      { bin: 'az', args: ['account', 'show'], timeoutMs: 60_000 },
      secrets,
    );
    if (res.exitCode !== 0) {
      if (res.timedOut || /Max retries|Connection|timed out/i.test(res.stderr)) {
        throw new BadRequestException({
          error: 'Could not reach Azure from the server. Check the server has internet access.',
        });
      }
      throw new BadRequestException({
        error: `Azure rejected these credentials: ${res.stderr.trim() || 'unknown error'}`,
      });
    }
    const out = res.json as { id: string; name?: string; user?: { name?: string } };
    return {
      account: out.id,
      arn: `${out.user?.name ?? secrets.accessKeyId} @ ${out.name ?? out.id}`,
      type: 'user',
    };
  }

  async validateKeys(secrets: Secrets): Promise<Identity> {
    try {
      if (providerOf(secrets) === 'azure') {
        return await this.validateAzure(secrets);
      }
      if (secrets.accessKeyId.startsWith('ASIA')) {
        throw new BadRequestException({ error: TEMP_KEY_MESSAGE });
      }
      const res = await this.cli.run(
        {
          bin: 'aws',
          args: [
            'sts',
            'get-caller-identity',
            '--cli-connect-timeout',
            '5',
            '--cli-read-timeout',
            '10',
          ],
          timeoutMs: 20_000,
        },
        secrets,
      );
      if (res.exitCode !== 0) {
        const target = secrets.endpointUrl ?? 'AWS';
        if (
          res.timedOut ||
          /Could not connect|Connect timeout|Read timeout|connection/i.test(
            res.stderr,
          )
        ) {
          const hint = secrets.endpointUrl
            ? ' From the Docker server use http://host.docker.internal:<port> (not localhost or a LAN IP); with `make dev` use http://localhost:<port>.'
            : ' Check the server has internet access.';
          throw new BadRequestException({
            error: `Could not reach ${target} from the server.${hint}`,
          });
        }
        throw new BadRequestException({
          error: `AWS rejected these keys: ${res.stderr.trim() || 'unknown error'}`,
        });
      }
      const out = res.json as { Account: string; Arn: string };
      return {
        account: out.Account,
        arn: out.Arn,
        type: out.Arn.endsWith(':root') ? 'root' : 'user',
      };
    } catch (error) {
      throw toServiceError(error, 'Could not validate keys');
    }
  }

  private async persist(
    contents: VaultContents,
    password: string,
  ): Promise<void> {
    await this.repository.write(
      await encryptSecrets(contents, password, this.kdf),
    );
  }

  private assertUniqueKey(
    accessKeyId: string,
    endpointUrl: string | undefined,
    exceptId?: string,
  ): void {
    const same = (a: StoredAccount) =>
      a.accessKeyId === accessKeyId &&
      (a.endpointUrl ?? '') === (endpointUrl ?? '') &&
      a.id !== exceptId;
    if (this.accounts().some(same)) {
      throw new BadRequestException({
        error: 'These keys are already saved as another account',
      });
    }
  }

  async setup(password: string): Promise<void> {
    try {
      if (this.state() !== 'setup') {
        throw new BadRequestException({ error: 'Already set up' });
      }
      if (password.length < MIN_PASSWORD) {
        throw new BadRequestException({
          error: `Password must be at least ${MIN_PASSWORD} characters`,
        });
      }
      const contents: VaultContents = {
        version: 2,
        accounts: [],
        activeAccountId: '',
      };
      await this.persist(contents, password);
      this.contents = contents;
      this.passwordInMemory = password;
    } catch (error) {
      throw toServiceError(error, 'Could not setup');
    }
  }

  hasAccounts(): boolean {
    return this.accounts().length > 0;
  }

  async unlock(password: string): Promise<boolean> {
    try {
      const file = await this.repository.read();
      if (!file) {
        throw new BadRequestException({ error: 'No vault; run setup first' });
      }
      let contents: VaultContents;
      try {
        contents = migrate(await decryptSecrets(file, password));
      } catch {
        return false;
      }
      this.contents = contents;
      this.passwordInMemory = password;
      this.identities.clear();
      await Promise.all(
        contents.accounts.map(async (a) => {
          this.identities.set(
            a.id,
            await this.validateKeys(toSecrets(a)).catch(() => null),
          );
        }),
      );
      if (contents.activeAccountId) {
        await this.notify({
          type: 'unlock',
          accountId: contents.activeAccountId,
        });
      }
      return true;
    } catch (error) {
      throw toServiceError(error, 'Could not unlock');
    }
  }

  lock(): void {
    this.contents = null;
    this.passwordInMemory = null;
    this.identities.clear();
  }

  async addAccount(
    input: AddAccountInput,
  ): Promise<{ account: StoredAccount; identity: Identity }> {
    try {
      const contents = this.unlocked();
      if (!input.accessKeyId || !input.secretAccessKey) {
        throw new BadRequestException({
          error: 'Access key ID and secret are required',
        });
      }
      const provider = input.provider ?? 'aws';
      const invalid = accountInputError(provider, input);
      if (invalid) {
        throw new BadRequestException({ error: invalid });
      }
      if (provider === 'azure' && (!input.tenantId || !input.subscriptionId)) {
        throw new BadRequestException({
          error: 'Tenant ID and subscription ID are required for Azure',
        });
      }
      this.assertUniqueKey(input.accessKeyId, input.endpointUrl);
      const account: StoredAccount =
        provider === 'azure'
          ? {
              id: randomUUID(),
              provider,
              name: input.name,
              tenantId: input.tenantId,
              subscriptionId: input.subscriptionId,
              accessKeyId: input.accessKeyId,
              secretAccessKey: input.secretAccessKey,
              region: input.region,
            }
          : { id: randomUUID(), ...input };
      const identity = await this.validateKeys(toSecrets(account));
      const isFirst = contents.accounts.length === 0;
      const next = {
        ...contents,
        accounts: [...contents.accounts, account],
        activeAccountId: isFirst ? account.id : contents.activeAccountId,
      };
      await this.persist(next, this.passwordInMemory!);
      this.contents = next;
      this.identities.set(account.id, identity);
      if (isFirst) {
        await this.notify({ type: 'activate', accountId: account.id });
      }
      return { account, identity };
    } catch (error) {
      throw toServiceError(error, 'Could not add account');
    }
  }

  async updateAccount(id: string, input: UpdateAccountInput): Promise<void> {
    try {
      const contents = this.unlocked();
      const current = this.account(id);
      const invalid = accountInputError(providerOf(current), { region: input.region });
      if (invalid) {
        throw new BadRequestException({ error: invalid });
      }
      if (providerOf(current) === 'azure' && input.endpointUrl) {
        throw new BadRequestException({ error: 'Endpoint URLs are only for AWS emulators' });
      }
      const updated: StoredAccount = {
        ...current,
        ...(input.name ? { name: input.name } : {}),
        ...(input.region ? { region: input.region } : {}),
        ...(input.endpointUrl !== undefined
          ? { endpointUrl: input.endpointUrl || undefined }
          : {}),
      };
      const next = {
        ...contents,
        accounts: contents.accounts.map((a) => (a.id === id ? updated : a)),
      };
      await this.persist(next, this.passwordInMemory!);
      this.contents = next;
      if (
        (input.region && input.region !== current.region) ||
        (input.endpointUrl !== undefined &&
          (input.endpointUrl || undefined) !== current.endpointUrl)
      ) {
        await this.notify({ type: 'region', accountId: id });
      }
    } catch (error) {
      throw toServiceError(error, 'Could not update account');
    }
  }

  async replaceKeys(
    id: string,
    accessKeyId: string,
    secretAccessKey: string,
  ): Promise<Identity> {
    try {
      const contents = this.unlocked();
      const current = this.account(id);
      const invalid = accountInputError(providerOf(current), { accessKeyId });
      if (invalid) {
        throw new BadRequestException({ error: invalid });
      }
      this.assertUniqueKey(accessKeyId, current.endpointUrl, id);
      const updated = { ...current, accessKeyId, secretAccessKey };
      const identity = await this.validateKeys(toSecrets(updated));
      const next = {
        ...contents,
        accounts: contents.accounts.map((a) => (a.id === id ? updated : a)),
      };
      await this.persist(next, this.passwordInMemory!);
      this.contents = next;
      this.identities.set(id, identity);
      await this.notify({ type: 'keys', accountId: id });
      return identity;
    } catch (error) {
      throw toServiceError(error, 'Could not replace keys');
    }
  }

  async removeAccount(id: string): Promise<void> {
    try {
      const contents = this.unlocked();
      this.account(id);
      if (contents.accounts.length === 1) {
        throw new BadRequestException({
          error:
            'Keep at least one account. Use "Delete stored keys" to remove everything.',
        });
      }
      const accounts = contents.accounts.filter((a) => a.id !== id);
      const activeAccountId =
        contents.activeAccountId === id
          ? accounts[0].id
          : contents.activeAccountId;
      const next = { ...contents, accounts, activeAccountId };
      await this.persist(next, this.passwordInMemory!);
      this.contents = next;
      this.identities.delete(id);
      await this.notify({ type: 'remove', accountId: id });
      if (activeAccountId !== contents.activeAccountId) {
        await this.notify({ type: 'activate', accountId: activeAccountId });
      }
    } catch (error) {
      throw toServiceError(error, 'Could not remove account');
    }
  }

  async activate(id: string): Promise<void> {
    try {
      const contents = this.unlocked();
      this.account(id);
      if (contents.activeAccountId === id) {
        return;
      }
      const next = { ...contents, activeAccountId: id };
      await this.persist(next, this.passwordInMemory!);
      this.contents = next;
      await this.notify({ type: 'activate', accountId: id });
    } catch (error) {
      throw toServiceError(error, 'Could not activate');
    }
  }

  async changePassword(
    oldPassword: string,
    newPassword: string,
  ): Promise<void> {
    try {
      if (oldPassword !== this.passwordInMemory) {
        throw new BadRequestException({ error: 'Current password is wrong' });
      }
      if (newPassword.length < MIN_PASSWORD) {
        throw new BadRequestException({
          error: `Master password must be at least ${MIN_PASSWORD} characters`,
        });
      }
      await this.persist(this.unlocked(), newPassword);
      this.passwordInMemory = newPassword;
    } catch (error) {
      throw toServiceError(error, 'Could not change password');
    }
  }

  async destroy(): Promise<void> {
    try {
      this.lock();
      await this.repository.remove();
    } catch (error) {
      throw toServiceError(error, 'Could not destroy');
    }
  }
}
