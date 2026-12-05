export const ALL_OPTION = '__all__';
export const SELECT_COLUMN = '__select';

export const cellValue = <T>(row: T, key: string): unknown => {
  return (row as Record<string, unknown>)[key];
};

export const resolve = <A, R>(value: R | ((arg: A) => R), arg: A): R => {
  return typeof value === 'function' ? (value as (arg: A) => R)(arg) : value;
};
