const STRIP = new Set([
  '$schema',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minLength',
  'maxLength',
  'minItems',
  'maxItems',
  'pattern',
  'default',
  'format',
]);

// strict tool use rejects these keywords; inputs are re-validated with zod on the server
export const cleanSchema = (node: unknown): unknown => {
  if (Array.isArray(node)) {
    return node.map(cleanSchema);
  }
  if (!node || typeof node !== 'object') {
    return node;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node)) {
    if (STRIP.has(k)) {
      continue;
    }
    out[k] = k === 'properties' ? Object.fromEntries(Object.entries(v as object).map(([p, s]) => [p, cleanSchema(s)])) : cleanSchema(v);
  }
  if (out.type === 'object') {
    out.additionalProperties = false;
    out.properties ??= {};
  }
  return out;
};
