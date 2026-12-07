import { AppAlert } from '@/components/common/app-alert';
import { AppCard } from '@/components/common/app-card';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';

import { useDeleteVault } from '../api/hook';

const fields: DynamicField[] = [
  {
    name: 'confirm',
    label: 'Confirm',
    type: 'text',
    placeholder: 'Type DELETE to confirm',
    validate: (value) =>
      value === 'DELETE' ? undefined : 'Type DELETE to confirm',
  },
];

export const DeleteVaultForm = () => {
  const { mutate: deleteVault, isPending: isDeleting } = useDeleteVault();

  return (
    <AppCard title="Delete stored keys" contentClassName="space-y-3">
      <AppAlert tone="destructive">
        This deletes the encrypted key file from this machine. Your cloud
        account is not touched. You'll go back to setup.
      </AppAlert>
      <DynamicForm
        fields={fields}
        submitLabel="Delete"
        submitVariant="destructive"
        isSubmitting={isDeleting}
        onSubmit={() => deleteVault()}
      />
    </AppCard>
  );
};
