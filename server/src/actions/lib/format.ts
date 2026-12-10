import type { Command } from '../../aws/types.js';
import type { Plan } from '../types.js';

const REF = /\{\{([a-z0-9-]+)\.([A-Za-z0-9_$]+)\}\}/g;

export function quote(a: string): string {
  return /^[A-Za-z0-9_\-./:=,@+%{}]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`;
}

/** Human-readable command; refs to earlier steps render as `<name from step id>`. */
export function formatCommand(cmd: Command, stdinFrom?: string): string {
  const parts = [cmd.bin, ...cmd.args].map((a) => quote(a).replace(REF, (_m, id, name) => `<${name} from step ${id}>`));
  let s = parts.join(' ');
  if (stdinFrom) {
    const [id, name] = stdinFrom.split('.');
    s += `  (stdin: <${name} from step ${id}>)`;
  }
  return s;
}

export function resolveRefs(text: string, captures: Record<string, unknown>): string {
  return text.replace(REF, (_m, id, name) => {
    const v = captures[`${id}.${name}`];
    if (v === undefined || v === null) throw new Error(`Missing value ${name} from step ${id}`);
    return String(v);
  });
}

export function writeSignature(plan: Plan): string[] {
  return plan.steps.filter((s) => s.kind === 'write').map((s) => formatCommand(s.cmd, s.stdinFrom));
}
