import { createFileRoute } from '@tanstack/react-router';

import { AppCard } from '@/components/common/app-card';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';

import { useUnlock } from './_lib/api/hook';

export const Route = createFileRoute('/unlock/')({ component: Unlock });

const fields: DynamicField[] = [
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'current-password',
    autoFocus: true,
  },
];

function Unlock() {
  const { mutate: unlock, isPending: isUnlocking } = useUnlock();

  return (
    <div className="mx-auto max-w-lg py-10">
      <AppCard
        title="Unlock"
        description="The server restarted. Enter your password to decrypt your cloud credentials into memory."
      >
        <DynamicForm
          fields={fields}
          submitLabel="Unlock"
          isSubmitting={isUnlocking}
          onSubmit={(values, reset) => {
            unlock(String(values.password), { onSuccess: reset });
          }}
        />
      </AppCard>
    </div>
  );
}
