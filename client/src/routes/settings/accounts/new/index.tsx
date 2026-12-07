import { createFileRoute } from '@tanstack/react-router';

import { AddAccountForm } from '@/components/accounts/add-account-form';
import { PageHeader } from '@/components/common/page-header';

export const Route = createFileRoute('/settings/accounts/new/')({
  component: NewAccountPage,
});

function NewAccountPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Add a cloud account"
        description="AWS keys (or a local emulator such as Floci), or an Azure service principal."
      />
      <AddAccountForm />
    </div>
  );
}
