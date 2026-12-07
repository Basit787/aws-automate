import { AppDialog } from '@/components/common/app-dialog';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';
import { useReplaceAccountKeys } from '@/routes/_lib/api/accounts/hook';
import type { AccountView } from '@/types';

type ReplaceKeysDialogProps = { account: AccountView; onClose: () => void };

const awsFields: DynamicField[] = [
  {
    name: 'accessKeyId',
    label: 'New access key ID',
    type: 'text',
    placeholder: 'AKIA…',
  },
  { name: 'secretAccessKey', label: 'New secret access key', type: 'password' },
];

const azureFields: DynamicField[] = [
  {
    name: 'accessKeyId',
    label: 'Client (application) ID',
    type: 'text',
    placeholder: '00000000-0000-0000-0000-000000000000',
  },
  { name: 'secretAccessKey', label: 'New client secret', type: 'password' },
];

export const ReplaceKeysDialog = ({
  account,
  onClose,
}: ReplaceKeysDialogProps) => {
  const { mutate: replaceKeys, isPending: isReplacing } =
    useReplaceAccountKeys();

  return (
    <AppDialog
      title={`Replace ${account.provider === 'azure' ? 'client secret' : 'keys'} for ${account.name}`}
      description={`Current key ${account.maskedKeyId}`}
      onClose={onClose}
    >
      <DynamicForm
        fields={account.provider === 'azure' ? azureFields : awsFields}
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
