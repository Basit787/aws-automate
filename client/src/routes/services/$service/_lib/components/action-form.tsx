import { useState } from 'react';

import { DynamicForm } from '@/components/form/dynamic-form';
import type { FormSpec } from '../specs';
import { FormExtras } from './form-extras';

type ActionFormProps = {
  spec: FormSpec;
  isPreparing: boolean;
  onSubmit: (
    values: Record<string, unknown>,
    extras: Record<string, unknown>,
  ) => void;
};

export const ActionForm = ({
  spec,
  isPreparing,
  onSubmit,
}: ActionFormProps) => {
  const [extras, setExtras] = useState<Record<string, unknown>>({});

  return (
    <DynamicForm
      fields={spec.fields}
      submitLabel="Review plan"
      isSubmitting={isPreparing}
      beforeSubmit={
        spec.extras && (
          <FormExtras
            extras={spec.extras}
            values={extras}
            onChange={(name, value) =>
              setExtras((prev) => ({ ...prev, [name]: value }))
            }
          />
        )
      }
      onSubmit={(values) => onSubmit(values, extras)}
    />
  );
};
