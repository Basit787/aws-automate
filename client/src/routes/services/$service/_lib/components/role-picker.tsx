import { AppSelect } from '@/components/common/app-select';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { buttonState } from '@/lib/perm';
import { usePermissions } from '@/routes/_lib/api/permissions/hook';
import { useRoleOptions } from '../api/hook';

export type RoleChoice = {
  name: string;
  create: boolean;
  policyArns: string[];
};

type RolePickerProps = {
  label: string;
  trustedService: string;
  suggested: string[];
  preselected: string[];
  value?: RoleChoice;
  onChange: (value?: RoleChoice) => void;
};

const NONE = '__none';
const NEW = '__new';

const shortName = (arn: string) => {
  return arn.split('/').pop() ?? arn;
};

export const RolePicker = ({
  label,
  trustedService,
  suggested,
  preselected,
  value,
  onChange,
}: RolePickerProps) => {
  const { data: permissions } = usePermissions();
  const map = permissions?.map;
  const canList = !!map && buttonState(map, 'iam', 'view') !== 'hide';
  const canCreate = !!map && buttonState(map, 'iam', 'create') !== 'hide';
  const canAttach = !!map && buttonState(map, 'iam', 'edit') !== 'hide';
  const { data: options, isLoading } = useRoleOptions(trustedService, canList);

  const selected = value?.create
    ? undefined
    : options?.roles.find((r) => r.name === value?.name);
  const policyChoices = [
    ...new Set([...suggested, ...(options?.policies ?? []).map((p) => p.arn)]),
  ].filter((arn) => !selected?.policies.includes(arn));
  const roleOptions = [
    { value: NONE, label: 'None: use the default' },
    ...(options?.roles ?? []).map((r) => ({
      value: r.name,
      label: `${r.name} · ${r.policies.length} ${r.policies.length === 1 ? 'policy' : 'policies'}`,
    })),
    ...(canCreate ? [{ value: NEW, label: 'Create a new role…' }] : []),
  ];

  const pick = (picked: string) => {
    if (picked === NONE) {
      onChange(undefined);
    } else if (picked === NEW) {
      onChange({ name: '', create: true, policyArns: preselected });
    } else {
      onChange({ name: picked, create: false, policyArns: [] });
    }
  };

  const togglePolicy = (arn: string, on: boolean) => {
    if (value) {
      onChange({
        ...value,
        policyArns: on
          ? [...value.policyArns, arn]
          : value.policyArns.filter((p) => p !== arn),
      });
    }
  };

  if (map && !canList && !canCreate) {
    return (
      <p className="text-xs text-muted-foreground">
        {label}: your keys can't read or create IAM roles, so the default is
        used.
      </p>
    );
  }

  return (
    <div className="grid gap-1.5">
      <Label>
        {label}
        <span className="font-normal text-muted-foreground">optional</span>
      </Label>
      <AppSelect
        value={!value ? NONE : value.create ? NEW : value.name}
        options={roleOptions}
        onChange={pick}
        disabled={isLoading}
        placeholder={isLoading ? 'Loading roles…' : undefined}
      />
      {value?.create && (
        <Input
          value={value.name}
          placeholder="new-role-name"
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
      )}
      {selected && selected.policies.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selected.policies.map((arn) => (
            <Badge key={arn} variant="secondary">
              {shortName(arn)}
            </Badge>
          ))}
        </div>
      )}
      {value && (value.create || canAttach) && policyChoices.length > 0 && (
        <div className="grid gap-1.5 rounded-md border p-2">
          <span className="text-xs text-muted-foreground">
            {value.create
              ? 'Policies for the new role'
              : 'Attach more policies'}
          </span>
          {policyChoices.map((arn) => (
            <Label key={arn} className="font-normal">
              <Checkbox
                checked={value.policyArns.includes(arn)}
                onCheckedChange={(on) => togglePolicy(arn, on === true)}
              />
              {shortName(arn)}
            </Label>
          ))}
        </div>
      )}
    </div>
  );
};
