import { AppDialog } from '@/components/common/app-dialog';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';
import { AZURE_LOCATIONS, REGIONS } from '@/lib/regions';
import { useUpdateAccount } from '@/routes/_lib/api/accounts/hook';
import type { AccountView } from '@/types';

type EditAccountDialogProps = { account: AccountView; onClose: () => void };

export const EditAccountDialog = ({
  account,
  onClose,
}: EditAccountDialogProps) => {
  const { mutate: updateAccount, isPending: isSaving } = useUpdateAccount();

  const isAzure = account.provider === 'azure';
  const fields: DynamicField[] = [
    {
      name: 'name',
      label: 'Account name',
      type: 'text',
      default: account.name,
    },
    {
      name: 'region',
      label: isAzure ? 'Default location' : 'Default region',
      type: 'select',
      options: isAzure ? AZURE_LOCATIONS : REGIONS,
      default: account.region,
    },
  ];
  if (!isAzure) {
    fields.push({
      name: 'endpointUrl',
      label: 'Endpoint URL',
      type: 'text',
      hint: 'empty for real AWS',
      placeholder: 'http://host.docker.internal:4566',
      optional: true,
      default: account.endpointUrl ?? '',
    });
  }

  return (
    <AppDialog title={`Edit ${account.name}`} onClose={onClose}>
      <DynamicForm
        fields={fields}
        submitLabel="Save"
        isSubmitting={isSaving}
        onSubmit={(values) => {
          updateAccount(
            {
              id: account.id,
              name: String(values.name).trim(),
              region: String(values.region),
              endpointUrl: isAzure
                ? undefined
                : String(values.endpointUrl).trim(),
            },
            { onSuccess: onClose },
          );
        }}
      />
    </AppDialog>
  );
};
