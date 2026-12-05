import { AppCard } from '@/components/common/app-card';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';
import { REGIONS } from '@/lib/regions';
import { useAddAccount } from '@/routes/_lib/api/accounts/hook';

type AddAccountFormProps = { title?: string; description?: string };

const fields: DynamicField[] = [
  { name: 'name', label: 'Account name', type: 'text', placeholder: 'staging' },
  {
    name: 'region',
    label: 'Default region',
    type: 'select',
    options: REGIONS,
    default: 'ap-south-1',
  },
  {
    name: 'accessKeyId',
    label: 'Access key ID',
    type: 'text',
    placeholder: 'AKIA…',
  },
  { name: 'secretAccessKey', label: 'Secret access key', type: 'password' },
  {
    name: 'endpointUrl',
    label: 'Endpoint URL',
    type: 'text',
    hint: 'optional, for a local emulator like Floci or LocalStack',
    placeholder: 'http://host.docker.internal:4566',
    fullWidth: true,
    validate: (value) =>
      !value || /^https?:\/\//.test(String(value))
        ? undefined
        : 'Must start with http:// or https://',
  },
];

export const AddAccountForm = ({
  title = 'Add an AWS account',
  description = 'Keys are checked with AWS, then encrypted with your password.',
}: AddAccountFormProps) => {
  const { mutate: addAccount, isPending: isAdding } = useAddAccount();

  return (
    <AppCard title={title} description={description}>
      <DynamicForm
        fields={fields}
        columns={2}
        submitLabel="Add account"
        isSubmitting={isAdding}
        onSubmit={(values, reset) => {
          addAccount(
            {
              name: String(values.name).trim(),
              accessKeyId: String(values.accessKeyId).trim(),
              secretAccessKey: String(values.secretAccessKey).trim(),
              region: String(values.region),
              endpointUrl: String(values.endpointUrl).trim() || undefined,
            },
            { onSuccess: reset },
          );
        }}
      />
    </AppCard>
  );
};
