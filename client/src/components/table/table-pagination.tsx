import type { Table } from '@tanstack/react-table';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from 'lucide-react';

import { ActionButton } from '@/components/common/action-button';
import { AppSelect } from '@/components/common/app-select';

type TablePaginationProps<T> = {
  table: Table<T>;
  pageSizes: number[];
};

export const TablePagination = <T,>({
  table,
  pageSizes,
}: TablePaginationProps<T>) => {
  const total = table.getFilteredRowModel().rows.length;
  const { pageIndex, pageSize } = table.getState().pagination;

  if (!total) {
    return null;
  }

  const first = pageIndex * pageSize + 1;
  const last = Math.min(total, first + pageSize - 1);
  const pageCount = table.getPageCount();
  const selected = table.getFilteredSelectedRowModel().rows.length;
  const buttons = [
    {
      label: 'First page',
      icon: ChevronsLeftIcon,
      disabled: !table.getCanPreviousPage(),
      onClick: () => table.firstPage(),
    },
    {
      label: 'Previous page',
      icon: ChevronLeftIcon,
      disabled: !table.getCanPreviousPage(),
      onClick: () => table.previousPage(),
    },
    {
      label: 'Next page',
      icon: ChevronRightIcon,
      disabled: !table.getCanNextPage(),
      onClick: () => table.nextPage(),
    },
    {
      label: 'Last page',
      icon: ChevronsRightIcon,
      disabled: !table.getCanNextPage(),
      onClick: () => table.lastPage(),
    },
  ];

  return (
    <div className="grid w-full grid-cols-3 items-center gap-3 border-t px-1 pt-3 text-xs text-muted-foreground">
      <span>
        Showing {first}–{last} of {total}
        {selected > 0 && ` · ${selected} selected`}
      </span>
      <div className="flex items-center justify-center gap-2">
        <span>Rows per page</span>
        <AppSelect
          value={String(pageSize)}
          options={pageSizes.map((s) => ({
            value: String(s),
            label: String(s),
          }))}
          onChange={(v) => table.setPageSize(Number(v))}
          size="sm"
          className="w-18"
        />
      </div>
      <div className="flex items-center justify-end gap-4">
        <span className="tabular-nums">
          Page {pageIndex + 1} of {pageCount}
        </span>
        <div className="flex items-center gap-1">
          {buttons.map((b) => (
            <ActionButton
              key={b.label}
              label=""
              icon={b.icon}
              tooltip={b.label}
              size="xs"
              variant="outline"
              disabled={b.disabled}
              onClick={b.onClick}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
