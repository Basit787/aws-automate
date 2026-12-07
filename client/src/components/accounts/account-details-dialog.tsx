import { AppDialog } from '@/components/common/app-dialog';
import { CopyButton } from '@/components/common/copy-button';
import { Badge } from '@/components/ui/badge';
import type { AccountView } from '@/types';

type AccountDetailsDialogProps = { account: AccountView; onClose: () => void };

export const AccountDetailsDialog = ({
  account,
  onClose,
}: AccountDetailsDialogProps) => {
  const rows =
    account.provider === 'azure'
      ? [
          { label: 'Name', value: account.name },
          { label: 'Cloud', value: 'Azure' },
          { label: 'Subscription', value: account.subscriptionId ?? '-' },
          { label: 'Tenant', value: account.tenantId ?? '-' },
          {
            label: 'Identity',
            value: account.identity?.arn ?? 'credentials invalid',
          },
          { label: 'Client ID', value: account.maskedKeyId },
          { label: 'Location', value: account.region },
        ]
      : [
          { label: 'Name', value: account.name },
          { label: 'Cloud', value: 'AWS' },
          {
            label: 'AWS account',
            value: account.identity?.account ?? 'keys invalid',
          },
          { label: 'Identity', value: account.identity?.arn ?? '-' },
          { label: 'Access key', value: account.maskedKeyId },
          { label: 'Region', value: account.region },
          { label: 'Endpoint', value: account.endpointUrl ?? 'AWS' },
        ];

  return (
    <AppDialog
      title={account.name}
      description={account.active ? 'Active account' : 'Saved account'}
      onClose={onClose}
    >
      <dl className="divide-y rounded-lg border">
        {rows.map((r) => (
          <div
            key={r.label}
            className="flex items-center justify-between gap-4 px-3 py-2 text-sm"
          >
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className="flex min-w-0 items-center gap-1 font-mono text-xs">
              <span className="truncate">{r.value}</span>
              {r.label === 'Identity' && account.identity && (
                <CopyButton value={account.identity.arn} />
              )}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-2">
        {account.active && <Badge>active</Badge>}
        {account.endpointUrl && <Badge variant="outline">local emulator</Badge>}
        {account.identity?.type === 'root' && (
          <Badge variant="destructive">root keys</Badge>
        )}
      </div>
    </AppDialog>
  );
};
