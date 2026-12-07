import { ActionError } from '../../actions/types.js';

const READ_VERB = /^(list|describe|get|head|ls|lookup|search|tail|wait|filter|batch-get|scan|query|simulate|validate|estimate|presign|help)\b/;

export const splitCommandLine = (line: string, bin: 'aws' | 'az' = 'aws'): string[] => {
  const args: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let hasToken = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else if (ch === '\\' && quote === '"' && i + 1 < line.length) {
        current += line[++i];
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
    } else if (/\s/.test(ch)) {
      if (hasToken) {
        args.push(current);
        current = '';
        hasToken = false;
      }
    } else {
      current += ch;
      hasToken = true;
    }
  }
  if (quote) {
    throw new ActionError('Unclosed quote in the command.');
  }
  if (hasToken) {
    args.push(current);
  }
  return args[0] === bin ? args.slice(1) : args;
};

export const commandKind = (args: string[]): 'read' | 'write' => {
  const verb = args[0] === 's3' ? (args[1] ?? '') : (args[1] ?? '');
  if (args[0] === 's3') {
    return /^(ls|presign)$/.test(verb) ? 'read' : 'write';
  }
  return READ_VERB.test(verb) ? 'read' : 'write';
};

const assertScratchPath = (value: string): void => {
  const local = value.replace(/^fileb?:\/\//, '');
  if (local === '/dev/stdout' || local === '-') {
    return;
  }
  if (local.startsWith('/') || local.startsWith('~') || local.includes('..')) {
    throw new ActionError(`Local path "${value}" is not allowed. Use a relative file name (the terminal runs in a scratch folder) or /dev/stdout.`);
  }
};

// the server's own files (DATA_DIR secrets, the app) must not be read or overwritten from the terminal;
// only real file arguments are checked, so AWS names like /aws/lambda/fn stay allowed
// az flags whose value is a local file or folder
const AZ_PATH_FLAG = /^--(file|source|path|destination|dest|template-file|parameters|ssh-key-values?|custom-data|output-file|cert-file|key-file|local-path|src)$/;

export const assertSafeLocalPaths = (args: string[], bin: 'aws' | 'az' = 'aws'): void => {
  if (bin === 'az') {
    args.forEach((arg, i) => {
      const [flag, inline] = arg.startsWith('--') && arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined];
      // @file loads a file into any argument
      if (arg.startsWith('@')) {
        assertScratchPath(arg.slice(1));
      }
      const value = inline ?? args[i + 1];
      if (AZ_PATH_FLAG.test(flag) && value && !value.startsWith('-') && !/^https?:\/\//.test(value) && !value.startsWith('ssh-') && !value.startsWith('{')) {
        assertScratchPath(value.replace(/^@/, ''));
      }
    });
    return;
  }
  for (const arg of args) {
    const value = arg.startsWith('--') && arg.includes('=') ? arg.slice(arg.indexOf('=') + 1) : arg;
    if (/^fileb?:\/\//.test(value)) {
      assertScratchPath(value);
    }
  }
  const positional = args.slice(2).filter((a) => !a.startsWith('-'));
  if (args[0] === 's3' && ['cp', 'mv', 'sync'].includes(args[1] ?? '')) {
    for (const value of positional.slice(0, 2)) {
      if (!value.startsWith('s3://')) {
        assertScratchPath(value);
      }
    }
  }
  if (args[0] === 'lambda' && args[1] === 'invoke' && positional.length) {
    assertScratchPath(args[args.length - 1]);
  }
};
