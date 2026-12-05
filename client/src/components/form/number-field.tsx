import { Input } from '@/components/ui/input';
import { useFieldContext } from './context/use-field-context';
import { FieldShell } from './field-shell';

type NumberFieldProps = { label: string; hint?: string };

export const NumberField = ({ label, hint }: NumberFieldProps) => {
  const field = useFieldContext<number>();

  return (
    <FieldShell
      name={field.name}
      label={label}
      hint={hint}
      errors={field.state.meta.isTouched ? field.state.meta.errors : []}
    >
      <Input
        id={field.name}
        type="number"
        value={Number.isNaN(field.state.value) ? '' : field.state.value}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.valueAsNumber)}
      />
    </FieldShell>
  );
};
