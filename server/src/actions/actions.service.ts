import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CliRunner } from '../aws/cli-runner.js';
import { maskKeyId } from '../aws/types.js';
import { CATALOG, type ServiceId } from '../permissions/catalog.js';
import { summarizePermissions } from '../permissions/derive.js';
import { PermissionsService } from '../permissions/permissions.service.js';
import { VaultService } from '../vault/vault.service.js';
import { execute } from './executor.js';
import { toBundleDto, type BundleDto } from './parsers/api.parser.js';
import { PlanStore } from './plan-store.js';
import { ALL_ACTIONS, getAction, missingPermissions } from './registry.js';
import { AuditRepository, type StepAuditInput } from './repositories/audit.repository.js';
import { ActionError, type ActionCtx, type ExecResult, type Plan, type StepEvent, type ViewAction, type WriteAction } from './types.js';

@Injectable()
export class ActionsService {
  constructor(
    private readonly vault: VaultService,
    private readonly cli: CliRunner,
    private readonly audit: AuditRepository,
    private readonly permissions: PermissionsService,
    private readonly plans: PlanStore,
    private readonly config: ConfigService,
  ) {}

  ctx(accountId?: string): ActionCtx {
    const id = accountId ?? this.vault.activeAccount().id;
    const secrets = this.vault.secretsFor(id);
    const identity = this.vault.identityFor(id);
    return {
      run: (cmd) => this.cli.run(cmd, secrets),
      region: secrets.region,
      account: identity?.account ?? '',
      endpointUrl: secrets.endpointUrl,
      emulatorRegistry: this.config.get<string>('EMULATOR_REGISTRY') ?? '127.0.0.1:5100',
      info: {
        permissionSummary: () => {
          const map = this.permissions.get(id);
          return map ? summarizePermissions(map) : 'Permissions have not been checked yet.';
        },
        whoami: () => ({
          accountName: this.vault.account(id).name,
          account: identity?.account,
          arn: identity?.arn,
          type: identity?.type,
          accessKey: maskKeyId(secrets.accessKeyId),
          region: secrets.region,
        }),
      },
    };
  }

  read(action: ViewAction, input: unknown): Promise<unknown> {
    return action.read(input, this.ctx());
  }

  async prepare(action: WriteAction, input: unknown): Promise<Plan> {
    const account = this.vault.activeAccount();
    const plan = await action.prepare(input, this.ctx(account.id));
    return { ...plan, accountId: account.id, accountName: account.name };
  }

  async execute(plan: Plan, onEvent: (e: StepEvent) => void): Promise<ExecResult> {
    const action = getAction(plan.actionId) as WriteAction;
    const accountId = plan.accountId ?? this.vault.activeAccount().id;
    let ctx: ActionCtx;
    try {
      ctx = this.ctx(accountId);
    } catch {
      return { status: 'error', failedStep: 'account', error: 'The account this plan was prepared for no longer exists.', completed: [] };
    }
    const accountName = plan.accountName ?? this.vault.account(accountId).name;
    const audit = { append: (entry: StepAuditInput) => this.audit.append({ ...entry, accountId, accountName }) };
    return execute(plan, action, ctx, audit, onEvent);
  }

  async listResources(service: string): Promise<unknown> {
    if (!(service in CATALOG)) {
      throw new NotFoundException({ error: 'Unknown service' });
    }
    const action = ALL_ACTIONS.find((a) => a.service === (service as ServiceId) && !a.mutating && a.listing);
    if (!action || action.mutating) {
      throw new NotFoundException({ error: 'No resource list for this service' });
    }
    return this.read(action, {});
  }

  async prepareFromDashboard(id: string, body: unknown): Promise<BundleDto> {
    const action = getAction(id);
    if (!action || !action.mutating) {
      throw new NotFoundException({ error: 'Unknown action' });
    }
    const map = await this.permissions.getOrRefresh();
    const missing = missingPermissions(action, map);
    if (missing.length) {
      throw new ForbiddenException({ error: 'Your keys are not allowed to do this', missing });
    }
    const parsed = action.inputSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new ActionError(parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '));
    }
    const plan = await this.prepare(action, parsed.data);
    return toBundleDto(this.plans.create([{ plan }]));
  }
}
