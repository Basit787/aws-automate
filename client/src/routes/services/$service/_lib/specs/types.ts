import type { LucideIcon } from 'lucide-react';

import type { Level } from '@/types';

export type Field = {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'checkbox' | 'textarea';
  options?: string[];
  default?: string | number | boolean;
  optional?: boolean;
  placeholder?: string;
  hint?: string;
};

export type Row = Record<string, unknown>;

export type FormSpec = {
  actionId: string;
  label: string;
  level: Level;
  fields: Field[];
  /** values taken from the selected table row */
  fromRow?: (row: Row) => Record<string, unknown>;
  /** turn form values into the action input */
  build?: (values: Record<string, unknown>) => Record<string, unknown>;
  /** only show the row button when this returns true */
  when?: (row: Row) => boolean;
};

export type ServiceSpec = {
  title: string;
  icon?: LucideIcon;
  columns: string[];
  create: FormSpec[];
  row: FormSpec[];
};
