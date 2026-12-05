import type { Table } from '@tanstack/react-table';
import { SearchIcon } from 'lucide-react';

import {
  ActionButton,
  type ActionButtonConfig,
} from '@/components/common/action-button';
import { AppSelect } from '@/components/common/app-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import type { BulkAction, FilterConfig } from './types';
import { ALL_OPTION, cellValue, resolve } from './utils';

type TableToolbarProps<T> = {
  table: Table<T>;
  rows: T[];
  filterConfig?: FilterConfig;
  actions: ActionButtonConfig[];
  bulkActions: BulkAction<T>[];
};

export const TableToolbar = <T,>({
  table,
  rows,
  filterConfig,
  actions,
  bulkActions,
}: TableToolbarProps<T>) => {
  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);
  const selectFilters = (filterConfig?.selects ?? []).map((f) => ({
    ...f,
    options:
      f.options ??
      [...new Set(rows.map((r) => String(cellValue(r, f.key) ?? '')))]
        .filter(Boolean)
        .sort()
        .map((v) => ({ value: v, label: v })),
  }));
  const search = filterConfig?.search;

  if (
    !search &&
    !selectFilters.length &&
    !actions.length &&
    !selectedRows.length
  ) {
    return null;
  }

  const setSelectFilter = (key: string, value: string) => {
    table
      .getColumn(key)
      ?.setFilterValue(value === ALL_OPTION ? undefined : value);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {search && (
        <div className="relative w-full max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={(table.getState().globalFilter as string) ?? ''}
            onChange={(e) => table.setGlobalFilter(e.target.value)}
            placeholder={search.placeholder ?? 'Search…'}
            className="pl-8"
          />
        </div>
      )}
      {selectFilters.map((f) => (
        <AppSelect
          key={f.key}
          value={
            (table.getColumn(f.key)?.getFilterValue() as string) ?? ALL_OPTION
          }
          options={[
            { value: ALL_OPTION, label: `All ${f.label}` },
            ...f.options,
          ]}
          onChange={(v) => setSelectFilter(f.key, v)}
          className="w-40"
        />
      ))}
      {selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-2 py-1">
          <span className="text-xs text-muted-foreground">
            {selectedRows.length} selected
          </span>
          {bulkActions.map((a) => (
            <ActionButton
              key={a.id ?? a.label}
              label={a.label}
              icon={a.icon}
              size="sm"
              variant={a.variant ?? 'outline'}
              tooltip={a.tooltip}
              disabled={resolve(a.disabled ?? false, selectedRows)}
              onClick={() => a.onClick(selectedRows)}
            />
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => table.resetRowSelection()}
          >
            Clear
          </Button>
        </div>
      )}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {actions.map((a) => (
          <ActionButton key={a.id ?? a.label} {...a} />
        ))}
      </div>
    </div>
  );
};
