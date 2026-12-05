import type { FormSpec } from './types';

/** Convert raw form strings to typed values and drop empty optionals. */
export function coerceValues(
  spec: FormSpec,
  raw: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of spec.fields) {
    const v = raw[f.name];
    if (f.type === 'checkbox') out[f.name] = !!v;
    else if (f.type === 'number')
      out[f.name] = v === '' || v === undefined ? undefined : Number(v);
    else if (f.optional && (v === '' || v === undefined)) continue;
    else out[f.name] = v;
  }
  return out;
}
