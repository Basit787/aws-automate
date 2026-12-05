import type { ReactNode } from 'react';

import { Label } from '@/components/ui/label';

type FieldShellProps = {
  name: string;
  label: string;
  hint?: string;
  errors: unknown[];
  children: ReactNode;
};

export const FieldShell = ({
  name,
  label,
  hint,
  errors,
  children,
}: FieldShellProps) => {
  const message = errors.find((e) => typeof e === 'string') as
    | string
    | undefined;

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>
        {label}
        {hint && (
          <span className="font-normal text-muted-foreground">{hint}</span>
        )}
      </Label>
      {children}
      {message && <p className="text-xs text-destructive">{message}</p>}
    </div>
  );
};
