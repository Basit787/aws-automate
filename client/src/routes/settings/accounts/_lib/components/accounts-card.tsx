import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';

import { AppCard } from '@/components/common/app-card';
import { AwsTable, type RowAction, type TableColumn } from '@/components/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useActivateAccount } from '@/routes/_lib/api/accounts/hook';
import {
  type AccountDialogKind,
  useAccountDialogStore,
} from '@/routes/_lib/stores/account-dialog-store';
import type { AccountView } from '@/types';

type AccountsCardProps = { accounts: AccountView[] };

const columns: TableColumn<AccountView>[] = [
  {
    key: 'name',
    header: 'Name',
    sortable: true,
    cell: (a) => (
      <span className="flex items-center gap-2 font-sans text-sm">
        {a.name}
        {a.active && <Badge>active</Badge>}
        {a.endpointUrl && <Badge variant="outline">local</Badge>}
      </span>
    ),
  },
  {
    key: 'account',
    header: 'Account / subscription',
    cell: (a) => a.identity?.account ?? 'keys invalid',
  },
  { key: 'maskedKeyId', header: 'Key' },
  { key: 'region', header: 'Region', sortable: true },
];

export const AccountsCard = ({ accounts }: AccountsCardProps) => {
  const { mutate: activate, isPending: isSwitching } = useActivateAccount();
  const openDialog = useAccountDialogStore((s) => s.open);

  const dialogAction = (
    label: string,
    kind: AccountDialogKind,
    extra: Partial<RowAction<AccountView>> = {},
  ): RowAction<AccountView> => ({
    label,
    onClick: (account) => openDialog(kind, account),
    ...extra,
  });
  const rowActions: RowAction<AccountView>[] = [
    {
      label: 'Use',
      onClick: (account) => activate(account.id),
      disabled: isSwitching,
      hidden: (account) => account.active,
      tooltip: 'Make this the active account',
    },
    dialogAction('View', 'view'),
    dialogAction('Edit', 'edit'),
    dialogAction('Keys', 'keys', { tooltip: 'Replace the access key' }),
    dialogAction('Remove', 'remove', {
      className: 'text-destructive',
      hidden: () => accounts.length === 1,
    }),
  ];

  return (
    <AppCard
      title="Cloud accounts"
      description="Plans always run in the account they were prepared for."
      action={
        <Button asChild size="sm">
          <Link to="/settings/accounts/new">
            <PlusIcon />
            Add account
          </Link>
        </Button>
      }
    >
      <AwsTable
        tableConfig={{
          columns,
          rows: accounts,
          getRowId: (a) => a.id,
          emptyText: 'No accounts',
          rowActions,
        }}
      />
    </AppCard>
  );
};
