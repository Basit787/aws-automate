import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import type { ActionButtonConfig } from '@/components/common/action-button';
import type { AppSelectOption } from '@/components/common/app-select';

export type TableColumn<T> = {
  key: string;
  header: string;
  cell?: (row: T) => ReactNode;
  sortable?: boolean;
  className?: string;
};

export type RowAction<T> = {
  id?: string;
  label: string;
  icon?: LucideIcon;
  onClick?: (row: T) => void;
  href?: (row: T) => string;
  target?: '_blank';
  tooltip?: string | ((row: T) => string | undefined);
  disabled?: boolean | ((row: T) => boolean);
  hidden?: (row: T) => boolean;
  variant?: ActionButtonConfig['variant'];
  className?: string;
};

export type BulkAction<T> = {
  id?: string;
  label: string;
  icon?: LucideIcon;
  onClick: (rows: T[]) => void;
  tooltip?: string;
  disabled?: boolean | ((rows: T[]) => boolean);
  variant?: ActionButtonConfig['variant'];
};

export type TableConfig<T> = {
  columns: TableColumn<T>[];
  rows: T[] | undefined;
  getRowId: (row: T) => string;
  isLoading?: boolean;
  emptyText: string;
  actions?: ActionButtonConfig[];
  rowActions?: RowAction<T>[];
  bulkActions?: BulkAction<T>[];
  /** rows per page; the first one is the default */
  pageSizes?: number[];
};

export type SelectFilter = {
  key: string;
  label: string;
  options?: AppSelectOption[];
};

export type FilterConfig = {
  search?: { placeholder?: string };
  selects?: SelectFilter[];
};
