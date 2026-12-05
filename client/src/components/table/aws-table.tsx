import {
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { useState } from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { RowActions } from './row-actions';
import { TableHeaderCell } from './table-header-cell';
import { TablePagination } from './table-pagination';
import { TableToolbar } from './table-toolbar';
import type { FilterConfig, TableConfig } from './types';
import { useTableColumns } from './use-table-columns';

const NO_ROWS: never[] = [];

type AwsTableProps<T> = {
  tableConfig: TableConfig<T>;
  filterConfig?: FilterConfig;
};

export const AwsTable = <T,>({
  tableConfig,
  filterConfig,
}: AwsTableProps<T>) => {
  const {
    columns,
    rows,
    getRowId,
    isLoading,
    emptyText,
    actions = [],
    rowActions = [],
    bulkActions = [],
    pageSizes = [10, 25, 50, 100],
  } = tableConfig;
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: pageSizes[0],
  });

  const selectable = bulkActions.length > 0;
  const columnDefs = useTableColumns(columns, selectable);
  const table = useReactTable({
    data: rows ?? NO_ROWS,
    columns: columnDefs,
    getRowId: (row) => getRowId(row),
    state: { sorting, globalFilter, columnFilters, rowSelection, pagination },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    enableRowSelection: selectable,
    globalFilterFn: 'includesString',
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const visibleRows = table.getRowModel().rows;
  const colSpan = columnDefs.length + (rowActions.length ? 1 : 0);
  const cellClass = (columnId: string) => {
    return (
      columns.find((c) => c.key === columnId)?.className ?? 'font-mono text-xs'
    );
  };

  return (
    <div className="space-y-3">
      <TableToolbar
        table={table}
        rows={rows ?? []}
        filterConfig={filterConfig}
        actions={actions}
        bulkActions={bulkActions}
      />
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHeaderCell key={header.id} header={header} />
                ))}
                {rowActions.length > 0 && <TableHead />}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={colSpan} className="text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            )}
            {!isLoading && visibleRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={colSpan} className="text-muted-foreground">
                  {rows?.length ? 'No rows match the filters.' : emptyText}
                </TableCell>
              </TableRow>
            )}
            {visibleRows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() ? 'selected' : undefined}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cellClass(cell.column.id)}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
                {rowActions.length > 0 && (
                  <TableCell className="text-right">
                    <RowActions row={row.original} actions={rowActions} />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <TablePagination table={table} pageSizes={pageSizes} />
    </div>
  );
};
