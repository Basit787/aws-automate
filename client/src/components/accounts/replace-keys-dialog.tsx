import { AppDialog } from '@/components/common/app-dialog';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';
import { useReplaceAccountKeys } from '@/routes/_lib/api/accounts/hook';
import type { AccountView } from '@/types';

type ReplaceKeysDialogProps = { account: AccountView; onClose: () => void };

const fields: DynamicField[] = [
  {
    name: 'accessKeyId',
    label: 'New access key ID',
    type: 'text',
    placeholder: 'AKIA…',
  },
  { name: 'secretAccessKey', label: 'New secret access key', type: 'password' },
];

export const ReplaceKeysDialog = ({
  account,
  onClose,
}: ReplaceKeysDialogProps) => {
  const { mutate: replaceKeys, isPending: isReplacing } =
    useReplaceAccountKeys();

  return (
    <AppDialog
      title={`Replace keys for ${account.name}`}
      description={`Current key ${account.maskedKeyId}`}
      onClose={onClose}
    >
      <DynamicForm
        fields={fields}
        submitLabel="Verify and save"
        isSubmitting={isReplacing}
        onSubmit={(values, reset) => {
          replaceKeys(
            {
              id: account.id,
              accessKeyId: String(values.accessKeyId).trim(),
              secretAccessKey: String(values.secretAccessKey).trim(),
            },
            {
              onSuccess: () => {
                reset();
                onClose();
              },
            },
          );
        }}
      />
    </AppDialog>
  );
};
