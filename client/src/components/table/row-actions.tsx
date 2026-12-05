import { ActionButton } from '@/components/common/action-button';

import type { RowAction } from './types';
import { resolve } from './utils';

type RowActionsProps<T> = { row: T; actions: RowAction<T>[] };

export const RowActions = <T,>({ row, actions }: RowActionsProps<T>) => {
  return (
    <div className="flex justify-end gap-1">
      {actions.map((a) => (
        <ActionButton
          key={a.id ?? a.label}
          label={a.label}
          icon={a.icon}
          size="sm"
          variant={a.variant ?? 'ghost'}
          className={a.className}
          target={a.target}
          href={a.href?.(row)}
          tooltip={a.tooltip ? resolve(a.tooltip, row) : undefined}
          disabled={resolve(a.disabled ?? false, row)}
          hidden={a.hidden?.(row)}
          onClick={a.onClick ? () => a.onClick?.(row) : undefined}
        />
      ))}
    </div>
  );
};
