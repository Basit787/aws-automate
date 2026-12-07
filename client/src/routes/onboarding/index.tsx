import { createFileRoute } from '@tanstack/react-router';
import { LogOutIcon } from 'lucide-react';

import { AddAccountForm } from '@/components/accounts/add-account-form';
import { AppAlert } from '@/components/common/app-alert';
import { Button } from '@/components/ui/button';
import { useSignOut } from '@/routes/_lib/api/auth/hook';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

export const Route = createFileRoute('/onboarding/')({ component: Onboarding });

function Onboarding() {
  const status = useStatusStore((s) => s.status);
  const { mutate: signOut, isPending: isSigningOut } = useSignOut();

  const name =
    status?.state === 'needs_account' ? status.user?.name : undefined;

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-12">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            {name ? `Welcome, ${name}` : 'Welcome'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Add the first AWS or Azure account you want to automate. You can add
            more later in Settings.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => signOut()}
          disabled={isSigningOut}
        >
          <LogOutIcon />
          Sign out
        </Button>
      </div>
      <AppAlert tone="info">
        AWS: use keys from a dedicated IAM user, not your root account, and let
        it call iam:SimulatePrincipalPolicy on itself. Azure: use a service
        principal with a role on the subscription (Reader lets the app detect
        permissions). See the docs for step-by-step setup.
      </AppAlert>
      <AddAccountForm title="Your first cloud account" />
    </div>
  );
}
