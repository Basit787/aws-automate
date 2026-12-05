import { RefreshCwIcon } from 'lucide-react';

import { AppCard } from '@/components/common/app-card';
import { Button } from '@/components/ui/button';
import { useRefreshPermissions } from '@/routes/_lib/api/permissions/hook';
import type { PermissionMap, UnlockedStatus } from '@/types';

type IdentityCardProps = {
  status: UnlockedStatus;
  map?: PermissionMap;
};

const sourceLabel = {
  simulated: 'read from IAM',
  probed: 'guessed',
  root: 'root',
} as const;

export const IdentityCard = ({ status, map }: IdentityCardProps) => {
  const { mutate: refresh, isPending: isRefreshing } = useRefreshPermissions();

  return (
    <AppCard contentClassName="flex flex-wrap items-start gap-4">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="text-xs tracking-wide text-muted-foreground uppercase">
          Active account · {status.accountName}
        </div>
        <div className="truncate font-mono text-sm">
          {status.identity?.arn ??
            'Unknown (keys may be invalid; replace them in Settings)'}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Account {status.identity?.account ?? '-'}</span>
          <span>Key {status.maskedKeyId}</span>
          <span>Region {status.region}</span>
          {map && (
            <span>
              Permissions: {sourceLabel[map.source]} ·{' '}
              {new Date(map.refreshedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>
      <Button
        variant="outline"
        onClick={() => refresh()}
        disabled={isRefreshing}
      >
        <RefreshCwIcon className={isRefreshing ? 'animate-spin' : ''} />
        Refresh permissions
      </Button>
    </AppCard>
  );
};
