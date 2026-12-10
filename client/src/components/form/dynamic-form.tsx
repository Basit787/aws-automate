import type { ReactNode } from 'react';

import { useAppForm } from './app-form';

export type FormValues = Record<string, unknown>;

export type DynamicField = {
  name: string;
  label: string;
  type: 'text' | 'password' | 'number' | 'select' | 'textarea' | 'checkbox';
  default?: string | number | boolean;
  options?: string[];
  placeholder?: string;
  hint?: string;
  optional?: boolean;
  autoComplete?: string;
  autoFocus?: boolean;
  rows?: number;
  mono?: boolean;
  fullWidth?: boolean;
  validate?: (value: unknown, values: FormValues) => string | undefined;
  listenTo?: string[];
};

type DynamicFormProps = {
  fields: DynamicField[];
  submitLabel: string;
  onSubmit: (values: FormValues, reset: () => void) => void;
  isSubmitting?: boolean;
  submitVariant?: 'default' | 'destructive';
  columns?: 1 | 2;
  beforeSubmit?: ReactNode;
  footer?: ReactNode;
};

const emptyValue = (field: DynamicField) => {
  if (field.default !== undefined) {
    return field.default;
  }
  if (field.type === 'checkbox') {
    return false;
  }
  return field.type === 'number' ? Number.NaN : '';
};

const isEmpty = (value: unknown) => {
  return (
    value === undefined ||
    (typeof value === 'string' && !value.trim()) ||
    (typeof value === 'number' && Number.isNaN(value))
  );
};

export const DynamicForm = ({
  fields,
  submitLabel,
  onSubmit,
  isSubmitting = false,
  submitVariant = 'default',
  columns = 1,
  beforeSubmit,
  footer,
}: DynamicFormProps) => {
  const form = useAppForm({
    defaultValues: Object.fromEntries(
      fields.map((f) => [f.name, emptyValue(f)]),
    ) as FormValues,
    onSubmit: ({ value, formApi }) => {
      onSubmit(value, () => formApi.reset());
    },
  });

  const wide = columns === 2 ? 'sm:col-span-2' : '';

  return (
    <form
      className={columns === 2 ? 'grid gap-3 sm:grid-cols-2' : 'space-y-3'}
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      {fields.map((f) => (
        <div key={f.name} className={f.fullWidth ? wide : ''}>
          <form.AppField
            name={f.name}
            validators={{
              onChangeListenTo: f.listenTo,
              onChange: ({ value, fieldApi }) => {
                if (f.validate) {
                  return f.validate(value, fieldApi.form.state.values);
                }
                return !f.optional && f.type !== 'checkbox' && isEmpty(value)
                  ? 'Required'
                  : undefined;
              },
            }}
          >
            {(field) => {
              const hint = f.hint ?? (f.optional ? 'optional' : undefined);
              if (f.type === 'checkbox') {
                return <field.CheckboxField label={f.label} />;
              }
              if (f.type === 'select') {
                return (
                  <field.SelectField
                    label={f.label}
                    hint={hint}
                    options={f.options ?? []}
                  />
                );
              }
              if (f.type === 'textarea') {
                return (
                  <field.TextareaField
                    label={f.label}
                    hint={hint}
                    rows={f.rows ?? 8}
                    placeholder={f.placeholder}
                    mono={f.mono}
                  />
                );
              }
              if (f.type === 'number') {
                return <field.NumberField label={f.label} hint={hint} />;
              }
              if (f.type === 'password') {
                return (
                  <field.PasswordField
                    label={f.label}
                    hint={hint}
                    autoComplete={f.autoComplete}
                    autoFocus={f.autoFocus}
                  />
                );
              }
              return (
                <field.TextField
                  label={f.label}
                  hint={hint}
                  placeholder={f.placeholder}
                  autoComplete={f.autoComplete}
                />
              );
            }}
          </form.AppField>
        </div>
      ))}
      {beforeSubmit && <div className={wide}>{beforeSubmit}</div>}
      <div className={wide}>
        <form.AppForm>
          <form.SubmitButton
            label={submitLabel}
            variant={submitVariant}
            loading={isSubmitting}
          />
        </form.AppForm>
      </div>
      {footer && <div className={wide}>{footer}</div>}
    </form>
  );
};
