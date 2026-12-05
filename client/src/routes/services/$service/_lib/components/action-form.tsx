import { DynamicForm } from '@/components/form/dynamic-form';
import type { FormSpec } from '../specs';

type ActionFormProps = {
  spec: FormSpec;
  isPreparing: boolean;
  onSubmit: (values: Record<string, unknown>) => void;
};

export const ActionForm = ({
  spec,
  isPreparing,
  onSubmit,
}: ActionFormProps) => {
  return (
    <DynamicForm
      fields={spec.fields}
      submitLabel="Review plan"
      isSubmitting={isPreparing}
      onSubmit={(values) => onSubmit(values)}
    />
  );
};
