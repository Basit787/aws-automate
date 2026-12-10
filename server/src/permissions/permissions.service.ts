import { Injectable } from '@nestjs/common';
import { CliRunner } from '../aws/cli-runner.js';
import { type Secrets, providerOf } from '../aws/types.js';
import { VaultService } from '../vault/vault.service.js';
import {
  CATALOG,
  type ServiceId,
  allCatalogActions,
  servicesFor,
} from './catalog.js';
import {
  type PermissionMap,
  type RawDecision,
  derivePermissionMap,
} from './lib/derive.js';
import { SnapshotRepository } from './repositories/snapshot.repository.js';
import { toServiceError } from '../common/errors/to-service-error.js';

const BATCH = 100;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class SimulateDeniedError extends Error {}

@Injectable()
export class PermissionsService {
  private readonly maps = new Map<string, PermissionMap>();
  private readonly inflight = new Map<string, Promise<PermissionMap>>();
  backoffMs = 500;

  constructor(
    private readonly vault: VaultService,
    private readonly cli: CliRunner,
    private readonly snapshots: SnapshotRepository,
  ) {
    vault.onChange((event) => {
      if (event.type === 'unlock') {
        this.maps.clear();
      } else {
        this.maps.delete(event.accountId);
      }
      if (
        event.type !== 'remove' &&
        event.accountId === vault.activeAccountId()
      ) {
        this.refresh(event.accountId).catch(() => undefined);
      }
    });
  }

  private resolve(accountId?: string): string {
    const id = accountId ?? this.vault.activeAccountId();
    if (!id) {
      throw new Error('Vault is locked');
    }
    return id;
  }

  get(accountId?: string): PermissionMap | null {
    if (this.vault.state() !== 'unlocked') {
      return null;
    }
    return this.maps.get(this.resolve(accountId)) ?? null;
  }

  async getOrRefresh(accountId?: string): Promise<PermissionMap> {
    try {
      return this.get(accountId) ?? (await this.refresh(accountId));
    } catch (error) {
      throw toServiceError(error, 'Could not get or refresh');
    }
  }

  async refresh(accountId?: string): Promise<PermissionMap> {
    try {
      const id = this.resolve(accountId);
      const existing = this.inflight.get(id);
      if (existing) {
        return await existing;
      }
      const run = this.discover(id)
        .then(async (map) => {
          this.maps.set(id, map);
          await this.snapshots.save(map, id).catch(() => undefined);
          return map;
        })
        .finally(() => {
          this.inflight.delete(id);
        });
      this.inflight.set(id, run);
      return await run;
    } catch (error) {
      throw toServiceError(error, 'Could not refresh permissions');
    }
  }

  private async discover(accountId: string): Promise<PermissionMap> {
    const secrets = this.vault.secretsFor(accountId);
    const identity =
      this.vault.identityFor(accountId) ??
      (await this.vault.validateKeys(secrets));
    const provider = providerOf(secrets);
    const serviceIds = servicesFor(provider);
    if (identity.type === 'root') {
      return derivePermissionMap({
        provider,
        identity,
        source: 'root',
        actionDecisions: {},
        probes: {},
      });
    }
    let decisions: Record<string, RawDecision>;
    try {
      decisions =
        provider === 'azure'
          ? await this.rbac(allCatalogActions(provider), secrets)
          : await this.simulate(identity.arn, allCatalogActions(), secrets);
    } catch (e) {
      if (!(e instanceof SimulateDeniedError)) {
        throw e;
      }
      const probes = await this.probe(serviceIds, secrets);
      return derivePermissionMap({
        provider,
        identity,
        source: 'probed',
        actionDecisions: {},
        probes,
      });
    }
    const needProbe = serviceIds.filter((s) =>
      Object.values(CATALOG[s].levels)
        .flat()
        .some((a) => decisions[a] === 'implicitDeny'),
    );
    const probes = await this.probe(needProbe, secrets);
    return derivePermissionMap({
      provider,
      identity,
      source: 'simulated',
      actionDecisions: decisions,
      probes,
    });
  }

  private async simulate(
    arn: string,
    actions: string[],
    secrets: Secrets,
  ): Promise<Record<string, RawDecision>> {
    const out: Record<string, RawDecision> = {};
    for (let i = 0; i < actions.length; i += BATCH) {
      const batch = actions.slice(i, i + BATCH);
      let attempt = 0;
      for (;;) {
        const res = await this.cli.run(
          {
            bin: 'aws',
            args: [
              'iam',
              'simulate-principal-policy',
              '--policy-source-arn',
              arn,
              '--action-names',
              ...batch,
            ],
          },
          secrets,
        );
        if (res.exitCode === 0) {
          const results =
            (
              res.json as {
                EvaluationResults?: {
                  EvalActionName: string;
                  EvalDecision: string;
                }[];
              }
            ).EvaluationResults ?? [];
          for (const r of results)
            out[r.EvalActionName] = normalize(r.EvalDecision);
          break;
        }
        if (/Throttl|Rate exceeded/i.test(res.stderr) && attempt < 3) {
          await sleep(this.backoffMs * 2 ** attempt);
          attempt += 1;
          continue;
        }
        // emulators (LocalEmu) report a caller such as user/moto that their IAM does not hold
        if (/AccessDenied|not authorized|NoSuchEntity/i.test(res.stderr))
          throw new SimulateDeniedError(res.stderr);
        throw new Error(`Permission check failed: ${res.stderr.trim()}`);
      }
    }
    return out;
  }

  /**
   * Azure has no policy simulator: read the service principal's role assignments and
   * evaluate each role's actions/notActions. Roles granted only below the subscription
   * (a resource group or resource) count as implicitDeny, so derive() probes them like
   * resource-scoped AWS policies.
   */
  private async rbac(
    actions: string[],
    secrets: Secrets,
  ): Promise<Record<string, RawDecision>> {
    const denied = (stderr: string) =>
      /AuthorizationFailed|does not have authorization|Insufficient privileges|Forbidden/i.test(
        stderr,
      );
    // the token's oid claim is the principal's object ID; looking it up in Entra ID would need Graph permissions
    const token = await this.cli.run(
      { bin: 'az', args: ['account', 'get-access-token'] },
      secrets,
    );
    const jwt = (token.json as { accessToken?: string } | undefined)
      ?.accessToken;
    if (token.exitCode !== 0 || !jwt) {
      throw new Error(`Permission check failed: ${token.stderr.trim()}`);
    }
    let oid: string;
    try {
      oid = (
        JSON.parse(
          Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'),
        ) as { oid: string }
      ).oid;
    } catch {
      throw new Error('Permission check failed: unreadable access token');
    }
    const list = await this.cli.run(
      {
        bin: 'az',
        args: [
          'role',
          'assignment',
          'list',
          '--assignee',
          oid,
          '--all',
          '--include-inherited',
          '--fill-principal-name',
          'false',
        ],
        timeoutMs: 60_000,
      },
      secrets,
    );
    if (list.exitCode !== 0) {
      if (denied(list.stderr)) throw new SimulateDeniedError(list.stderr);
      throw new Error(`Permission check failed: ${list.stderr.trim()}`);
    }
    const assignments =
      (list.json as { roleDefinitionId?: string; scope?: string }[]) ?? [];
    const subscription = `/subscriptions/${secrets.subscriptionId ?? ''}`.toLowerCase();
    const roleIds = [
      ...new Set(
        assignments
          .map((a) => a.roleDefinitionId?.split('/').pop())
          .filter((id): id is string => !!id),
      ),
    ];
    const roles = new Map<string, { actions: RegExp[]; notActions: RegExp[] }[]>();
    await Promise.all(
      roleIds.map(async (id) => {
        const res = await this.cli.run(
          {
            bin: 'az',
            args: ['role', 'definition', 'list', '--name', id, '--scope', subscription],
          },
          secrets,
        );
        if (res.exitCode !== 0) {
          if (denied(res.stderr)) throw new SimulateDeniedError(res.stderr);
          throw new Error(`Permission check failed: ${res.stderr.trim()}`);
        }
        const defs =
          (res.json as {
            permissions?: { actions?: string[]; notActions?: string[] }[];
          }[]) ?? [];
        roles.set(
          id,
          defs.flatMap((d) =>
            (d.permissions ?? []).map((p) => ({
              actions: (p.actions ?? []).map(toPattern),
              notActions: (p.notActions ?? []).map(toPattern),
            })),
          ),
        );
      }),
    );
    const grants = assignments.map((a) => {
      const scope = (a.scope ?? '').toLowerCase();
      return {
        whole:
          scope === '/' ||
          scope === subscription ||
          scope.startsWith('/providers/microsoft.management/managementgroups/'),
        blocks: roles.get(a.roleDefinitionId?.split('/').pop() ?? '') ?? [],
      };
    });
    const out: Record<string, RawDecision> = {};
    for (const action of actions) {
      const ok = grants.some(
        (g) =>
          g.whole &&
          g.blocks.some(
            (b) =>
              b.actions.some((r) => r.test(action)) &&
              !b.notActions.some((r) => r.test(action)),
          ),
      );
      out[action] = ok ? 'allowed' : 'implicitDeny';
    }
    return out;
  }

  private async probe(
    services: ServiceId[],
    secrets: Secrets,
  ): Promise<Partial<Record<ServiceId, boolean>>> {
    const entries = await Promise.all(
      services.map(async (s) => {
        const res = await this.cli.run(
          {
            bin: providerOf(secrets) === 'azure' ? 'az' : 'aws',
            args: CATALOG[s].probe,
            timeoutMs: providerOf(secrets) === 'azure' ? 60_000 : 20_000,
          },
          secrets,
        );
        return [s, res.exitCode === 0] as const;
      }),
    );
    return Object.fromEntries(entries);
  }
}

// RBAC action patterns use * wildcards (e.g. Microsoft.Storage/* or */read) and match case-insensitively
function toPattern(action: string): RegExp {
  const escaped = action.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i');
}

function normalize(d: string): RawDecision {
  if (d === 'allowed') return 'allowed';
  if (d === 'explicitDeny') return 'explicitDeny';
  return 'implicitDeny';
}
