import { AppSelect } from '@/components/common/app-select';
import { Label } from '@/components/ui/label';
import { buttonState } from '@/lib/perm';
import { usePermissions } from '@/routes/_lib/api/permissions/hook';
import { useResources } from '../api/hook';

type SecretPickerProps = {
  label: string;
  hint: string;
  value?: string;
  onChange: (value?: string) => void;
};

const NONE = '__none';

export const SecretPicker = ({
  label,
  hint,
  value,
  onChange,
}: SecretPickerProps) => {
  const { data: permissions } = usePermissions();
  const map = permissions?.map;
  const canList =
    !!map && buttonState(map, 'secretsmanager', 'view') !== 'hide';
  const { data: rows, isLoading } = useResources('secretsmanager');

  const options = [
    { value: NONE, label: 'None' },
    ...(rows ?? []).map((r) => ({
      value: String(r.name),
      label: String(r.name),
    })),
  ];

  if (map && !canList) {
    return null;
  }

  return (
    <div className="grid gap-1.5">
      <Label>
        {label}
        <span className="font-normal text-muted-foreground">{hint}</span>
      </Label>
      <AppSelect
        value={value ?? NONE}
        options={options}
        disabled={isLoading}
        onChange={(picked) => onChange(picked === NONE ? undefined : picked)}
      />
    </div>
  );
};
