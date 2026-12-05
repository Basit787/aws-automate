import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';

import { Checkbox } from '@/components/ui/checkbox';

import type { TableColumn } from './types';
import { cellValue, SELECT_COLUMN } from './utils';

export const useTableColumns = <T,>(
  columns: TableColumn<T>[],
  selectable: boolean,
) => {
  return useMemo<ColumnDef<T>[]>(() => {
    const defs: ColumnDef<T>[] = columns.map((c) => ({
      id: c.key,
      accessorFn: (row) => {
        const v = cellValue(row, c.key);
        return v === undefined || v === null ? '' : String(v);
      },
      header: c.header,
      enableSorting: !!c.sortable,
      filterFn: (row, id, value) => row.getValue(id) === value,
      cell: ({ row, getValue }) =>
        c.cell ? c.cell(row.original) : (getValue() as string),
    }));
    if (selectable) {
      defs.unshift({
        id: SELECT_COLUMN,
        enableSorting: false,
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all"
            checked={
              table.getIsAllRowsSelected() ||
              (table.getIsSomeRowsSelected() && 'indeterminate')
            }
            onCheckedChange={(v) => table.toggleAllRowsSelected(!!v)}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            aria-label="Select row"
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(!!v)}
          />
        ),
      });
    }
    return defs;
  }, [columns, selectable]);
};
