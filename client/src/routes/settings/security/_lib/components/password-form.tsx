import { AppCard } from '@/components/common/app-card';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';

import { useChangePassword } from '../api/hook';

const fields: DynamicField[] = [
  {
    name: 'oldPassword',
    label: 'Current password',
    type: 'password',
    autoComplete: 'current-password',
  },
  {
    name: 'newPassword',
    label: 'New password',
    type: 'password',
    autoComplete: 'new-password',
    validate: (value) =>
      String(value).length < 8 ? 'At least 8 characters' : undefined,
  },
];

export const PasswordForm = () => {
  const { mutate: changePassword, isPending: isChanging } = useChangePassword();

  return (
    <AppCard title="Master password">
      <DynamicForm
        fields={fields}
        submitLabel="Change password"
        isSubmitting={isChanging}
        onSubmit={(values, reset) => {
          changePassword(
            {
              oldPassword: String(values.oldPassword),
              newPassword: String(values.newPassword),
            },
            { onSuccess: reset },
          );
        }}
      />
    </AppCard>
  );
};
