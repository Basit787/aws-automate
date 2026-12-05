import { Textarea } from '@/components/ui/textarea';
import { useFieldContext } from './context/use-field-context';
import { FieldShell } from './field-shell';

type TextareaFieldProps = {
  label: string;
  hint?: string;
  rows?: number;
  placeholder?: string;
  mono?: boolean;
};

export const TextareaField = ({
  label,
  hint,
  rows = 6,
  placeholder,
  mono = true,
}: TextareaFieldProps) => {
  const field = useFieldContext<string>();

  return (
    <FieldShell
      name={field.name}
      label={label}
      hint={hint}
      errors={field.state.meta.isTouched ? field.state.meta.errors : []}
    >
      <Textarea
        id={field.name}
        rows={rows}
        placeholder={placeholder}
        className={mono ? 'font-mono text-xs' : ''}
        value={field.state.value ?? ''}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.value)}
      />
    </FieldShell>
  );
};
