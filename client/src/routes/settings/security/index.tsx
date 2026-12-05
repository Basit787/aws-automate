import { createFileRoute } from '@tanstack/react-router';

import { PageHeader } from '@/components/common/page-header';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { DeleteVaultForm } from './_lib/components/delete-vault-form';
import { PasswordForm } from './_lib/components/password-form';

export const Route = createFileRoute('/settings/security/')({
  component: SecurityPage,
});

function SecurityPage() {
  const status = useStatusStore((s) => s.status);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Security"
        description={
          status?.state === 'unlocked' && status.user
            ? `Signed in as ${status.user.email}`
            : undefined
        }
      />
      <PasswordForm />
      <DeleteVaultForm />
    </div>
  );
}
