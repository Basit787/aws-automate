import { AppSelect } from '@/components/common/app-select';
import { useFieldContext } from './context/use-field-context';
import { FieldShell } from './field-shell';

type SelectFieldProps = { label: string; hint?: string; options: string[] };

export const SelectField = ({ label, hint, options }: SelectFieldProps) => {
  const field = useFieldContext<string>();

  return (
    <FieldShell
      name={field.name}
      label={label}
      hint={hint}
      errors={field.state.meta.errors}
    >
      <AppSelect
        id={field.name}
        value={field.state.value}
        options={options.map((o) => ({ value: o, label: o }))}
        onChange={(v) => field.handleChange(v)}
        className="w-full"
      />
    </FieldShell>
  );
};
