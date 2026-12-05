import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

import { useFieldContext } from './context/use-field-context';

type CheckboxFieldProps = { label: string };

export const CheckboxField = ({ label }: CheckboxFieldProps) => {
  const field = useFieldContext<boolean>();

  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={field.name}
        checked={!!field.state.value}
        onCheckedChange={(v) => field.handleChange(v === true)}
      />
      <Label htmlFor={field.name}>{label}</Label>
    </div>
  );
};
