import type { FormExtra } from '../specs';
import { type BucketGrant, BucketGrantPicker } from './bucket-grant-picker';
import { KeyValueEditor } from './key-value-editor';
import { type RoleChoice, RolePicker } from './role-picker';
import { SecretPicker } from './secret-picker';

type FormExtrasProps = {
  extras: FormExtra[];
  values: Record<string, unknown>;
  onChange: (name: string, value: unknown) => void;
};

export const FormExtras = ({ extras, values, onChange }: FormExtrasProps) => {
  return (
    <div className="grid gap-3">
      {extras.map((x) => {
        if (x.kind === 'role') {
          return (
            <RolePicker
              key={x.name}
              label={x.label}
              trustedService={x.trustedService}
              suggested={x.suggested}
              preselected={x.preselected}
              value={values[x.name] as RoleChoice | undefined}
              onChange={(v) => onChange(x.name, v)}
            />
          );
        }
        if (x.kind === 'bucketGrant') {
          return (
            <BucketGrantPicker
              key={x.name}
              label={x.label}
              value={values[x.name] as BucketGrant | undefined}
              onChange={(v) => onChange(x.name, v)}
            />
          );
        }
        if (x.kind === 'secret') {
          return (
            <SecretPicker
              key={x.name}
              label={x.label}
              hint={x.hint}
              value={values[x.name] as string | undefined}
              onChange={(v) => onChange(x.name, v)}
            />
          );
        }
        return (
          <KeyValueEditor
            key={x.name}
            label={x.label}
            onChange={(v) => onChange(x.name, v)}
          />
        );
      })}
    </div>
  );
};
