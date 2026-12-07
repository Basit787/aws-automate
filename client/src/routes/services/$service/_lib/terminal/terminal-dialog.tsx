import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { AppDialog } from '@/components/common/app-dialog';
import { useRunTerminalCommand } from '../api/hook';
import { CommandChip } from './command-chip';
import type { CommandContext, CommandSuggestion } from './terminal-commands';
import { toLocalCommand } from './terminal-commands';
import { TerminalEntry, type TerminalLine } from './terminal-entry';

type TerminalDialogProps = {
  service: string;
  title: string;
  context: CommandContext;
  suggestions: CommandSuggestion[];
  localExtras: CommandSuggestion[];
  onClose: () => void;
};

let nextLineId = 1;

const SHELL_COMMANDS = new Set([
  'ls',
  'cd',
  'pwd',
  'cat',
  'echo',
  'mkdir',
  'rm',
  'cp',
  'mv',
  'touch',
  'ssh',
  'sudo',
  'vim',
  'nano',
  'git',
  'docker',
  'node',
  'npm',
  'python',
  'python3',
]);

const AWS_HELP = `Runs AWS CLI commands in the active account. The leading "aws" is optional.

  s3 ls                         list buckets
  ec2 describe-instances        list instances
  sts get-caller-identity       who am I

Reads run at once. Commands that change AWS ask "yes" first and are audited.

Keys:  Enter run · Shift+Enter or trailing \\ new line · ↑/↓ history
       Ctrl+L clear · Ctrl+C cancel line
Built-ins: help, history, clear`;

const AZURE_HELP = `Runs Azure CLI commands in the active subscription. The leading "az" is optional.

  group list                    list resource groups
  vm list -d                    list VMs with power state
  account show                  who am I

Reads (list, show, …) run at once. Commands that change Azure ask "yes" first and are audited.

Keys:  Enter run · Shift+Enter or trailing \\ new line · ↑/↓ history
       Ctrl+L clear · Ctrl+C cancel line
Built-ins: help, history, clear`;

export const TerminalDialog = ({
  service,
  title,
  context,
  suggestions,
  localExtras,
  onClose,
}: TerminalDialogProps) => {
  const { mutate: run, isPending: isRunning } = useRunTerminalCommand(service);
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [awaitingConfirm, setAwaitingConfirm] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const bin = context.provider === 'azure' ? 'az' : 'aws';
  const cliName = context.provider === 'azure' ? 'Azure CLI' : 'AWS CLI';
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (lines.length) {
      endRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [lines]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure the prompt height whenever its text changes
  useEffect(() => {
    const el = inputRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [input]);

  useEffect(() => {
    if (!isRunning) {
      inputRef.current?.focus();
    }
  }, [isRunning]);

  const updateLine = (id: number, patch: Partial<TerminalLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const execute = (command: string, confirm = false) => {
    const id = nextLineId++;
    setLines((prev) => [...prev, { id, command, pending: true }]);
    run(
      { command, confirm },
      {
        onSuccess: (result) => {
          updateLine(id, { pending: false, result });
          setAwaitingConfirm(
            result.status === 'needs_confirmation' ? command : null,
          );
        },
        onError: (error) => {
          updateLine(id, { pending: false, error: error.message });
        },
      },
    );
  };

  const editCommand = (command: string) => {
    setInput(command.replace(/^(aws|az)\s+/, ''));
    setHistoryIndex(-1);
    inputRef.current?.focus();
  };

  const focusPrompt = () => {
    if (!window.getSelection()?.toString()) {
      inputRef.current?.focus();
    }
  };

  const submit = () => {
    const value = input
      .replace(/\\\n/g, ' ')
      .replace(/\s*\n\s*/g, ' ')
      .trim();
    if (!value) {
      return;
    }
    setInput('');
    setHistoryIndex(-1);
    if (awaitingConfirm) {
      const confirmed = value.toLowerCase() === 'yes';
      setLines((prev) => [
        ...prev,
        {
          id: nextLineId++,
          command: value,
          reply: true,
          error: confirmed ? undefined : 'Cancelled.',
        },
      ]);
      if (confirmed) {
        execute(awaitingConfirm, true);
      }
      setAwaitingConfirm(null);
      return;
    }
    if (value === 'clear') {
      setLines([]);
      return;
    }
    setHistory((prev) => [value, ...prev].slice(0, 50));
    const word = value.split(/\s+/)[0];
    if (value === 'help' || value === 'history') {
      const text =
        value === 'help'
          ? bin === 'az'
            ? AZURE_HELP
            : AWS_HELP
          : history
              .slice()
              .reverse()
              .map((h, i) => `${String(i + 1).padStart(4)}  ${h}`)
              .join('\n') || '(empty)';
      setLines((prev) => [
        ...prev,
        { id: nextLineId++, command: value, local: true, text },
      ]);
      return;
    }
    if (SHELL_COMMANDS.has(word)) {
      setLines((prev) => [
        ...prev,
        {
          id: nextLineId++,
          command: value,
          local: true,
          error: `command not found: ${word}\nThis is an ${cliName} terminal, not a shell. Try "help".`,
        },
      ]);
      return;
    }
    execute(value);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const caret = e.currentTarget.selectionStart;
    const onFirstLine = !input.slice(0, caret).includes('\n');
    const onLastLine = !input.slice(caret).includes('\n');
    if (e.key === 'Enter' && !e.shiftKey && !input.endsWith('\\')) {
      e.preventDefault();
      submit();
    } else if (e.ctrlKey && e.key === 'l') {
      e.preventDefault();
      setLines([]);
    } else if (
      e.ctrlKey &&
      e.key === 'c' &&
      !window.getSelection()?.toString()
    ) {
      e.preventDefault();
      setInput('');
      setHistoryIndex(-1);
      setAwaitingConfirm(null);
    } else if (e.key === 'ArrowUp' && onFirstLine && history.length) {
      e.preventDefault();
      const next = Math.min(historyIndex + 1, history.length - 1);
      setHistoryIndex(next);
      setInput(history[next]);
    } else if (e.key === 'ArrowDown' && onLastLine && historyIndex >= 0) {
      e.preventDefault();
      const next = historyIndex - 1;
      setHistoryIndex(next);
      setInput(next >= 0 ? history[next] : '');
    }
  };

  return (
    <AppDialog
      title={`Terminal · ${title}`}
      description={`Runs ${bin} commands in the active account. Reads run at once; changes ask for confirmation and are audited.`}
      onClose={onClose}
      className="sm:max-w-4xl"
    >
      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((s) => (
          <CommandChip
            key={s.label}
            label={s.label}
            command={s.command}
            copyValue={toLocalCommand(s.command, context)}
            onRun={() => editCommand(s.command)}
          />
        ))}
      </div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: clicking the terminal focuses its prompt, like a real terminal */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the prompt inside handles the keyboard */}
      <div
        className="cursor-text overflow-hidden rounded-lg border bg-background font-mono text-xs"
        onClick={focusPrompt}
      >
        <div className="flex items-center gap-1.5 border-b px-3 py-2">
          <span className="size-2.5 rounded-full bg-destructive" />
          <span className="size-2.5 rounded-full bg-warning" />
          <span className="size-2.5 rounded-full bg-success" />
          <span className="ml-2 text-muted-foreground">
            {bin} — {context.region}
          </span>
        </div>
        <div className="h-96 space-y-1 overflow-y-auto p-3 leading-5">
          <div className="text-muted-foreground">
            {cliName} terminal · {context.region}. Type "help" for commands.
          </div>
          {lines.map((line) => (
            <TerminalEntry
              key={line.id}
              line={line}
              bin={bin}
              prompt={`${context.region} $`}
              onEdit={() => editCommand(line.command)}
            />
          ))}
          <div ref={endRef} className="flex items-start gap-2">
            <span
              className={`shrink-0 ${awaitingConfirm ? 'text-warning' : 'text-success'}`}
            >
              {awaitingConfirm ? 'Run it? (yes/no)' : `${context.region} $`}
            </span>
            {!awaitingConfirm && (
              <span className="shrink-0 text-muted-foreground">{bin}</span>
            )}
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={isRunning}
              spellCheck={false}
              autoComplete="off"
              className="min-w-0 flex-1 resize-none overflow-hidden bg-transparent caret-success outline-none disabled:opacity-0"
            />
          </div>
        </div>
      </div>
      {localExtras.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs text-muted-foreground">
            On your machine (uses your own {cliName} login, never the app's)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {localExtras.map((s) => (
              <CommandChip
                key={s.label}
                label={s.label}
                command={s.command}
                copyValue={s.command}
              />
            ))}
          </div>
        </div>
      )}
    </AppDialog>
  );
};
