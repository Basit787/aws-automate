import { Injectable } from '@nestjs/common';
import { CliRunner } from '../aws/cli-runner.js';
import type { Secrets } from '../aws/types.js';
import { VaultService } from '../vault/vault.service.js';
import {
  CATALOG,
  SERVICE_IDS,
  type ServiceId,
  allCatalogActions,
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
    if (identity.type === 'root') {
      return derivePermissionMap({
        identity,
        source: 'root',
        actionDecisions: {},
        probes: {},
      });
    }
    let decisions: Record<string, RawDecision>;
    try {
      decisions = await this.simulate(
        identity.arn,
        allCatalogActions(),
        secrets,
      );
    } catch (e) {
      if (!(e instanceof SimulateDeniedError)) {
        throw e;
      }
      const probes = await this.probe(SERVICE_IDS, secrets);
      return derivePermissionMap({
        identity,
        source: 'probed',
        actionDecisions: {},
        probes,
      });
    }
    const needProbe = SERVICE_IDS.filter((s) =>
      Object.values(CATALOG[s].levels)
        .flat()
        .some((a) => decisions[a] === 'implicitDeny'),
    );
    const probes = await this.probe(needProbe, secrets);
    return derivePermissionMap({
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
        if (/AccessDenied|not authorized/i.test(res.stderr))
          throw new SimulateDeniedError(res.stderr);
        throw new Error(`Permission check failed: ${res.stderr.trim()}`);
      }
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
          { bin: 'aws', args: CATALOG[s].probe, timeoutMs: 20_000 },
          secrets,
        );
        return [s, res.exitCode === 0] as const;
      }),
    );
    return Object.fromEntries(entries);
  }
}

function normalize(d: string): RawDecision {
  if (d === 'allowed') return 'allowed';
  if (d === 'explicitDeny') return 'explicitDeny';
  return 'implicitDeny';
}
