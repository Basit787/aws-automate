import { flexRender, type Header } from '@tanstack/react-table';
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TableHead } from '@/components/ui/table';

import { SELECT_COLUMN } from './utils';

type TableHeaderCellProps<T> = { header: Header<T, unknown> };

export const TableHeaderCell = <T,>({ header }: TableHeaderCellProps<T>) => {
  const label = flexRender(header.column.columnDef.header, header.getContext());
  const sorted = header.column.getIsSorted();

  return (
    <TableHead className={header.id === SELECT_COLUMN ? 'w-8' : undefined}>
      {header.column.getCanSort() ? (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2.5"
          onClick={header.column.getToggleSortingHandler()}
        >
          {label}
          {sorted === 'asc' && <ArrowUpIcon />}
          {sorted === 'desc' && <ArrowDownIcon />}
          {!sorted && <ArrowUpDownIcon className="opacity-40" />}
        </Button>
      ) : (
        label
      )}
    </TableHead>
  );
};
