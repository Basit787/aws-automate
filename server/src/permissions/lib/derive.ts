import type { Identity, Provider } from '../../aws/types.js';
import { CATALOG, LEVELS, type Level, type ServiceId, allCatalogActions, servicesFor } from '../catalog.js';

export type Decision = 'allowed' | 'denied' | 'unknown';
export type RawDecision = 'allowed' | 'implicitDeny' | 'explicitDeny';
export type Source = 'simulated' | 'probed' | 'root';

export type PermissionMap = {
  provider: Provider;
  identity: Identity;
  source: Source;
  services: Record<ServiceId, Record<Level, Decision>>;
  actions: Record<string, Decision>;
  refreshedAt: string;
};

export type DeriveInput = {
  /** defaults to aws */
  provider?: Provider;
  identity: Identity;
  source: Source;
  actionDecisions: Record<string, RawDecision>;
  probes: Partial<Record<ServiceId, boolean>>;
};

function combine(ds: Decision[]): Decision {
  if (ds.every((d) => d === 'allowed')) return 'allowed';
  if (ds.some((d) => d === 'denied')) return 'denied';
  return 'unknown';
}

function serviceForAction(action: string, provider: Provider): { service: ServiceId; level: Level } | null {
  for (const s of servicesFor(provider)) for (const l of LEVELS) if (CATALOG[s].levels[l].includes(action)) return { service: s, level: l };
  return null;
}

export function derivePermissionMap(input: DeriveInput): PermissionMap {
  const services = {} as PermissionMap['services'];
  const actions: Record<string, Decision> = {};
  const refreshedAt = new Date().toISOString();
  const provider = input.provider ?? 'aws';
  const SERVICE_IDS = servicesFor(provider);

  if (input.source === 'root') {
    for (const s of SERVICE_IDS) services[s] = { view: 'allowed', create: 'allowed', edit: 'allowed', delete: 'allowed' };
    for (const a of allCatalogActions(provider)) actions[a] = 'allowed';
    return { provider, identity: input.identity, source: 'root', services, actions, refreshedAt };
  }

  if (input.source === 'probed') {
    for (const s of SERVICE_IDS) {
      const ok = !!input.probes[s];
      services[s] = {
        view: ok ? 'allowed' : 'denied',
        create: ok ? 'unknown' : 'denied',
        edit: ok ? 'unknown' : 'denied',
        delete: ok ? 'unknown' : 'denied',
      };
      for (const l of LEVELS) for (const a of CATALOG[s].levels[l]) actions[a] ??= services[s][l];
    }
    for (const a of allCatalogActions(provider)) actions[a] ??= 'unknown';
    return { provider, identity: input.identity, source: 'probed', services, actions, refreshedAt };
  }

  const decide = (action: string, service: ServiceId, level: Level): Decision => {
    const raw = input.actionDecisions[action];
    if (raw === 'allowed') return 'allowed';
    if (raw === 'explicitDeny') return 'denied';
    if (raw === undefined) return 'unknown';
    // implicitDeny: simulation runs against "*", so resource-scoped allows look denied.
    if (input.probes[service]) return level === 'view' ? 'allowed' : 'unknown';
    return 'denied';
  };

  for (const s of SERVICE_IDS) {
    services[s] = {} as Record<Level, Decision>;
    for (const l of LEVELS) {
      const ds = CATALOG[s].levels[l].map((a) => decide(a, s, l));
      services[s][l] = combine(ds);
    }
  }
  for (const a of allCatalogActions(provider)) {
    const owner = serviceForAction(a, provider);
    const raw = input.actionDecisions[a];
    if (owner) actions[a] = decide(a, owner.service, owner.level);
    else actions[a] = raw === 'allowed' ? 'allowed' : raw === 'explicitDeny' ? 'denied' : raw ? 'unknown' : 'unknown';
  }
  return { provider, identity: input.identity, source: 'simulated', services, actions, refreshedAt };
}

/** Plain-text summary used in the chat system prompt and the get_permissions tool. */
export function summarizePermissions(map: PermissionMap): string {
  const lines = [
    `Identity: ${map.identity.arn} (account ${map.identity.account}${map.identity.type === 'root' ? ', ROOT' : ''})`,
    `Cloud: ${map.provider === 'azure' ? 'Azure (RBAC operations)' : 'AWS (IAM actions)'}`,
    `Source: ${map.source === 'probed' ? 'guessed from read probes (keys cannot read their own policies)' : map.source}`,
  ];
  for (const s of Object.keys(map.services) as ServiceId[]) {
    const lv = map.services[s];
    const fmt = (d: Decision) => LEVELS.filter((l) => lv[l] === d).join(', ') || '-';
    lines.push(`${CATALOG[s].name} [${s}]: allowed: ${fmt('allowed')}; unknown: ${fmt('unknown')}; denied: ${fmt('denied')}`);
  }
  return lines.join('\n');
}
