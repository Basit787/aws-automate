import { createFileRoute } from '@tanstack/react-router';

import { PageHeader } from '@/components/common/page-header';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { AccountsCard } from './_lib/components/accounts-card';

export const Route = createFileRoute('/settings/accounts/')({
  component: AccountsPage,
});

function AccountsPage() {
  const status = useStatusStore((s) => s.status);

  if (status?.state !== 'unlocked') {
    return null;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="Cloud accounts"
        description="Every account's keys are encrypted with your password."
      />
      <AccountsCard accounts={status.accounts} />
    </div>
  );
}
