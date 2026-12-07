import { createFileRoute } from '@tanstack/react-router';

import { AppAlert } from '@/components/common/app-alert';
import { IdentityCard } from '@/components/dashboard/identity-card';
import { ServiceCard } from '@/components/dashboard/service-card';
import { visibleServices } from '@/lib/perm';
import { usePermissions } from '@/routes/_lib/api/permissions/hook';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

export const Route = createFileRoute('/')({ component: Dashboard });

function Dashboard() {
  const status = useStatusStore((s) => s.status);
  const { data, isLoading, error } = usePermissions();

  if (status?.state !== 'unlocked') {
    return null;
  }
  const map = data?.map;
  const visible = map ? visibleServices(map) : [];
  const hidden =
    map && data
      ? Object.keys(map.services)
          .filter((s) => !visible.includes(s))
          .map((s) => data.catalog[s].name)
      : [];

  return (
    <div className="space-y-6">
      <IdentityCard status={status} map={map} />
      {map?.identity.type === 'root' && (
        <AppAlert tone="destructive">
          You're using root account keys: everything is allowed. Prefer an IAM
          user with limited permissions.
        </AppAlert>
      )}
      {map?.source === 'probed' && (
        <AppAlert tone="warning" title="Permissions guessed">
          {map.provider === 'azure'
            ? "The service principal can't read its role assignments (missing Microsoft.Authorization/roleAssignments/read)."
            : "Your keys can't read their own policies (missing iam:SimulatePrincipalPolicy)."}{' '}
          Visible services were confirmed with a read call; buttons marked ⚠ may
          fail.
        </AppAlert>
      )}
      {error && <AppAlert tone="destructive">{error.message}</AppAlert>}
      {isLoading && (
        <p className="text-sm text-muted-foreground">
          Checking what your keys can do…
        </p>
      )}
      {map && data && (
        <>
          <div className="flex items-baseline justify-between">
            <h1 className="text-lg font-semibold">Services you can access</h1>
            <span className="text-xs text-muted-foreground">
              {visible.length} of {Object.keys(map.services).length} checked
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((id) => (
              <ServiceCard
                key={id}
                id={id}
                name={data.catalog[id].name}
                hasPage={data.catalog[id].hasPage}
                levels={map.services[id]}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Hidden: {hidden.join(', ') || 'none'}. Permissions are a best
            estimate; {map.provider === 'azure' ? 'Azure' : 'AWS'} has the final
            say on every call.
          </p>
        </>
      )}
    </div>
  );
}
