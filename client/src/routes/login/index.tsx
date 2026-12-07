import { createFileRoute, Link } from '@tanstack/react-router';

import { AppCard } from '@/components/common/app-card';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';

import { useSignIn } from './_lib/api/hook';

export const Route = createFileRoute('/login/')({ component: Login });

const fields: DynamicField[] = [
  {
    name: 'email',
    label: 'Email',
    type: 'text',
    autoComplete: 'email',
    validate: (value) =>
      String(value).includes('@') ? undefined : 'Enter your email',
  },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'current-password',
  },
];

function Login() {
  const { mutate: signIn, isPending: isSigningIn } = useSignIn();

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <AppCard
        title="Sign in"
        description="Your password also unlocks the cloud credentials stored on this machine."
      >
        <DynamicForm
          fields={fields}
          submitLabel="Sign in"
          isSubmitting={isSigningIn}
          onSubmit={(values) => {
            signIn({
              email: String(values.email).trim(),
              password: String(values.password),
            });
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
