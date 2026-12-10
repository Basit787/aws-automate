import { useState } from 'react';

import { AppCard } from '@/components/common/app-card';
import { type DynamicField, DynamicForm } from '@/components/form/dynamic-form';
import { Button } from '@/components/ui/button';
import { AZURE_LOCATIONS, PROVIDER_LABEL, REGIONS } from '@/lib/regions';
import { useAddAccount } from '@/routes/_lib/api/accounts/hook';
import type { Provider } from '@/types';

type AddAccountFormProps = { title?: string; description?: string };

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const guid = (value: unknown) => {
  return GUID.test(String(value).trim()) ? undefined : 'Must be a GUID';
};

const LOCAL = import.meta.env.DEV;

const awsFields: DynamicField[] = [
  {
    name: 'name',
    label: 'Account name',
    type: 'text',
    placeholder: 'staging',
    default: LOCAL ? 'test' : undefined,
  },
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
    default: LOCAL ? 'test' : undefined,
  },
  {
    name: 'secretAccessKey',
    label: 'Secret access key',
    type: 'password',
    default: LOCAL ? 'test' : undefined,
  },
  {
    name: 'endpointUrl',
    label: 'Endpoint URL',
    type: 'text',
    hint: 'optional, for a local emulator like Floci or LocalStack',
    placeholder: 'http://host.docker.internal:4566',
    default: LOCAL ? 'http://host.docker.internal:4566' : undefined,
    fullWidth: true,
    validate: (value) =>
      !value || /^https?:\/\//.test(String(value))
        ? undefined
        : 'Must start with http:// or https://',
  },
];

const azureFields: DynamicField[] = [
  {
    name: 'name',
    label: 'Account name',
    type: 'text',
    placeholder: 'azure-prod',
  },
  {
    name: 'region',
    label: 'Default location',
    type: 'select',
    options: AZURE_LOCATIONS,
    default: 'eastus',
  },
  {
    name: 'tenantId',
    label: 'Tenant (directory) ID',
    type: 'text',
    placeholder: '00000000-0000-0000-0000-000000000000',
    validate: guid,
  },
  {
    name: 'subscriptionId',
    label: 'Subscription ID',
    type: 'text',
    placeholder: '00000000-0000-0000-0000-000000000000',
    validate: guid,
  },
  {
    name: 'accessKeyId',
    label: 'Client (application) ID',
    type: 'text',
    placeholder: '00000000-0000-0000-0000-000000000000',
    validate: guid,
  },
  { name: 'secretAccessKey', label: 'Client secret', type: 'password' },
];

const providers: Provider[] = ['aws', 'azure'];

const descriptions: Record<Provider, string> = {
  aws: 'Keys are checked with AWS, then encrypted with your password.',
  azure:
    'The service principal signs in to Azure, then its secret is encrypted with your password.',
};

export const AddAccountForm = ({
  title = 'Add a cloud account',
  description,
}: AddAccountFormProps) => {
  const [provider, setProvider] = useState<Provider>('aws');

  const { mutate: addAccount, isPending: isAdding } = useAddAccount();

  return (
    <AppCard title={title} description={description ?? descriptions[provider]}>
      <div className="mb-4 inline-flex gap-1 rounded-md border bg-muted/40 p-1">
        {providers.map((p) => (
          <Button
            key={p}
            type="button"
            size="sm"
            variant={provider === p ? 'default' : 'ghost'}
            onClick={() => setProvider(p)}
          >
            {PROVIDER_LABEL[p]}
          </Button>
        ))}
      </div>
      <DynamicForm
        key={provider}
        fields={provider === 'azure' ? azureFields : awsFields}
        columns={2}
        submitLabel={`Add ${PROVIDER_LABEL[provider]} account`}
        isSubmitting={isAdding}
        onSubmit={(values, reset) => {
          addAccount(
            provider === 'azure'
              ? {
                  provider,
                  name: String(values.name).trim(),
                  tenantId: String(values.tenantId).trim(),
                  subscriptionId: String(values.subscriptionId).trim(),
                  accessKeyId: String(values.accessKeyId).trim(),
                  secretAccessKey: String(values.secretAccessKey).trim(),
                  region: String(values.region),
                }
              : {
                  provider,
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
