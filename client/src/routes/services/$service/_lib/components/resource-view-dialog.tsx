import { useEffect } from 'react';

import { AppDialog } from '@/components/common/app-dialog';
import { CopyButton } from '@/components/common/copy-button';
import { useRunTerminalCommand } from '../api/hook';
import type { Row } from '../specs';
import {
  type CommandContext,
  toLocalCommand,
} from '../terminal/terminal-commands';

type ResourceViewDialogProps = {
  service: string;
  title: string;
  row: Row;
  viewCommand: string;
  context: CommandContext;
  onClose: () => void;
};

export const ResourceViewDialog = ({
  service,
  title,
  row,
  viewCommand,
  context,
  onClose,
}: ResourceViewDialogProps) => {
  const {
    mutate: run,
    data,
    error,
    isPending,
  } = useRunTerminalCommand(service);

  useEffect(() => {
    run({ command: viewCommand });
  }, [run, viewCommand]);

  const fields = Object.entries(row);
  const localCommand = toLocalCommand(viewCommand, context);

  return (
    <AppDialog
      title={title}
      description={`Summary and full details from ${context.provider === 'azure' ? 'Azure' : 'AWS'}`}
      onClose={onClose}
      className="sm:max-w-3xl"
    >
      <dl className="divide-y rounded-lg border">
        {fields.map(([key, value]) => (
          <div
            key={key}
            className="flex items-center justify-between gap-4 px-3 py-1.5 text-sm"
          >
            <dt className="shrink-0 text-muted-foreground">{key}</dt>
            <dd className="flex min-w-0 items-center gap-1 font-mono text-xs">
              <span className="truncate">{String(value ?? '')}</span>
              {value !== '' && value !== undefined && (
                <CopyButton value={String(value)} />
              )}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center gap-2 rounded-md border px-2 py-1">
        <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">
          {localCommand}
        </code>
        <CopyButton value={localCommand} label="Copy for your terminal" />
      </div>
      <pre className="max-h-80 overflow-auto rounded-lg border bg-black/60 p-3 font-mono text-xs break-all whitespace-pre-wrap">
        {isPending && 'Loading details…'}
        {error?.message}
        {data?.output}
      </pre>
    </AppDialog>
  );
};
