import { createFileRoute, Link } from '@tanstack/react-router';

import { AppCard } from '@/components/common/app-card';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';

import { useSetup } from './_lib/api/hook';

export const Route = createFileRoute('/setup/')({ component: Setup });

const fields: DynamicField[] = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  {
    name: 'email',
    label: 'Email',
    type: 'text',
    autoComplete: 'email',
    validate: (value) =>
      String(value).includes('@') ? undefined : 'Enter a valid email',
  },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    hint: 'at least 8 characters',
    autoComplete: 'new-password',
    validate: (value) =>
      String(value).length < 8 ? 'At least 8 characters' : undefined,
  },
  {
    name: 'confirm',
    label: 'Repeat password',
    type: 'password',
    autoComplete: 'new-password',
    listenTo: ['password'],
    validate: (value, values) =>
      value !== values.password ? "Passwords don't match" : undefined,
  },
];

function Setup() {
  const { mutate: saveSetup, isPending: isSaving } = useSetup();

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <AppCard
        title="Create your login"
        description="One login for this machine. Your password also encrypts the cloud credentials you add next."
      >
        <DynamicForm
          fields={fields}
          submitLabel="Create login"
          isSubmitting={isSaving}
          onSubmit={(values, reset) => {
            saveSetup(
              {
                name: String(values.name).trim(),
                email: String(values.email).trim(),
                password: String(values.password),
              },
              { onSuccess: reset },
            );
          }}
          footer={
            <Link
              to="/welcome"
              className="block text-xs text-muted-foreground hover:text-foreground"
            >
              ← Back
            </Link>
          }
        />
      </AppCard>
    </div>
  );
}
