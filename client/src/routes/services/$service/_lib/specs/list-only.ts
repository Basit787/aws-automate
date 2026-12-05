import type { ServiceSpec } from './types';

export const listOnly = (title: string, columns: string[]): ServiceSpec => ({
  title,
  columns,
  create: [],
  row: [],
});
