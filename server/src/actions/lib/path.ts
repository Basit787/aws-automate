/**
 * Tiny JSON path: `a.b[0].c` and a filter `[?key=value]` (first match).
 */
export function getPath(obj: unknown, expr: string): unknown {
  const tokens = expr.match(/[^.[\]]+|\[\d+\]|\[\?[^\]]+\]/g) ?? [];
  let cur: unknown = obj;
  for (const t of tokens) {
    if (cur === null || cur === undefined) return undefined;
    if (t.startsWith('[?')) {
      const [k, v] = t.slice(2, -1).split('=');
      if (!Array.isArray(cur)) return undefined;
      cur = cur.find((x) => x && typeof x === 'object' && String((x as Record<string, unknown>)[k]) === v);
    } else if (t.startsWith('[')) {
      if (!Array.isArray(cur)) return undefined;
      cur = cur[Number(t.slice(1, -1))];
    } else {
      cur = (cur as Record<string, unknown>)[t];
    }
  }
  return cur;
}
