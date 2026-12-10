import { AppSelect } from '@/components/common/app-select';
import { Label } from '@/components/ui/label';
import { buttonState } from '@/lib/perm';
import { usePermissions } from '@/routes/_lib/api/permissions/hook';
import { useRoleOptions } from '../api/hook';

export type BucketGrant = {
  role: string;
  access: 'read' | 'read-write';
};

type BucketGrantPickerProps = {
  label: string;
  value?: BucketGrant;
  onChange: (value?: BucketGrant) => void;
};

const NONE = '__none';

const accessOptions = [
  { value: 'read', label: 'Read' },
  { value: 'read-write', label: 'Read and write' },
];

export const BucketGrantPicker = ({
  label,
  value,
  onChange,
}: BucketGrantPickerProps) => {
  const { data: permissions } = usePermissions();
  const map = permissions?.map;
  const canList = !!map && buttonState(map, 'iam', 'view') !== 'hide';
  const { data: options, isLoading } = useRoleOptions(undefined, canList);

  const roleOptions = [
    { value: NONE, label: 'Nobody else: keep it private' },
    ...(options?.roles ?? []).map((r) => ({ value: r.name, label: r.name })),
  ];

  if (map && !canList) {
    return null;
  }

  return (
    <div className="grid gap-1.5">
      <Label>
        {label}
        <span className="font-normal text-muted-foreground">optional</span>
      </Label>
      <div className="grid gap-2 sm:grid-cols-2">
        <AppSelect
          value={value?.role ?? NONE}
          options={roleOptions}
          disabled={isLoading}
          onChange={(role) =>
            onChange(
              role === NONE
                ? undefined
                : { role, access: value?.access ?? 'read' },
            )
          }
        />
        {value && (
          <AppSelect
            value={value.access}
            options={accessOptions}
            onChange={(access) =>
              onChange({ ...value, access: access as BucketGrant['access'] })
            }
          />
        )}
      </div>
    </div>
  );
};
