import { ALL_ACTIONS } from '../../actions/registry.js';
import { allCatalogActions } from '../catalog.js';
import { derivePermissionMap } from './derive.js';

const identity = { account: '123456789012', arn: 'arn:aws:iam::123456789012:user/me', type: 'user' as const };
const allAllowed = () => Object.fromEntries(allCatalogActions().map((a) => [a, 'allowed' as const]));

describe('derivePermissionMap', () => {
  it('root → everything allowed', () => {
    const m = derivePermissionMap({ identity: { ...identity, type: 'root' }, source: 'root', actionDecisions: {}, probes: {} });
    expect(m.services.ec2).toEqual({ view: 'allowed', create: 'allowed', edit: 'allowed', delete: 'allowed' });
  });

  it('all allowed', () => {
    const m = derivePermissionMap({ identity, source: 'simulated', actionDecisions: allAllowed(), probes: {} });
    expect(m.services.s3.delete).toBe('allowed');
    expect(m.actions['s3:CreateBucket']).toBe('allowed');
  });

  it('explicitDeny wins over a successful probe', () => {
    const d = { ...allAllowed(), 's3:CreateBucket': 'explicitDeny' as const };
    const m = derivePermissionMap({ identity, source: 'simulated', actionDecisions: d, probes: { s3: true } });
    expect(m.services.s3.create).toBe('denied');
  });

  it('implicitDeny + probe ok → view allowed, writes unknown (resource-scoped policy)', () => {
    const d: Record<string, any> = { ...allAllowed() };
    for (const a of ['s3:ListAllMyBuckets', 's3:ListBucket', 's3:CreateBucket', 's3:DeleteBucket']) d[a] = 'implicitDeny';
    const m = derivePermissionMap({ identity, source: 'simulated', actionDecisions: d, probes: { s3: true } });
    expect(m.services.s3.view).toBe('allowed');
    expect(m.services.s3.create).toBe('unknown');
    expect(m.services.s3.delete).toBe('unknown');
  });

  it('implicitDeny + probe failed → denied', () => {
    const d = { ...allAllowed(), 'ec2:DescribeInstances': 'implicitDeny' as const };
    const m = derivePermissionMap({ identity, source: 'simulated', actionDecisions: d, probes: { ec2: false } });
    expect(m.services.ec2.view).toBe('denied');
  });

  it('probed source: view from probe, writes unknown', () => {
    const m = derivePermissionMap({ identity, source: 'probed', actionDecisions: {}, probes: { s3: true, ec2: false } });
    expect(m.services.s3).toEqual({ view: 'allowed', create: 'unknown', edit: 'unknown', delete: 'unknown' });
    expect(m.services.ec2.view).toBe('denied');
  });

  it('catalog covers every IAM action a built-in action needs', () => {
    const known = new Set([...allCatalogActions(), ...allCatalogActions('azure')]);
    const missing = ALL_ACTIONS.flatMap((a) => a.iamActions).filter((a) => !known.has(a));
    expect(missing).toEqual([]);
  });
});
