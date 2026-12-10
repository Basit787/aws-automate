import { PencilIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import type { TerminalResult } from '../api/api';

export type TerminalLine = {
  id: number;
  command: string;
  result?: TerminalResult;
  error?: string;
  pending?: boolean;
  reply?: boolean;
  local?: boolean;
  text?: string;
  prompt?: ReactNode;
};

type TerminalEntryProps = {
  line: TerminalLine;
  bin?: 'aws' | 'az';
  prompt: ReactNode;
  onEdit?: () => void;
};

export const TerminalEntry = ({
  line,
  bin,
  prompt,
  onEdit,
}: TerminalEntryProps) => {
  const command =
    !bin || line.reply || line.local || !line.command.startsWith(`${bin} `)
      ? line.command
      : line.command.slice(bin.length + 1);
  const isError = !!bin && (!!line.error || line.result?.status === 'error');
  const output =
    line.text ??
    line.error ??
    (line.result?.status === 'needs_confirmation'
      ? bin
        ? `This changes ${bin === 'az' ? 'Azure' : 'AWS'} in ${line.result.accountName}.`
        : `Commands run as root on the instance through SSM and are audited in ${line.result.accountName}. Confirm once for this session.`
      : line.result?.output);

  return (
    <div className="group">
      <div className="flex items-start gap-2">
        <span
          className={`shrink-0 ${line.reply ? 'text-warning' : bin ? 'text-success' : ''}`}
        >
          {line.reply ? 'Run it? (yes/no)' : (line.prompt ?? prompt)}
        </span>
        {bin && !line.reply && !line.local && (
          <span className="shrink-0 text-muted-foreground">{bin}</span>
        )}
        <span className="min-w-0 flex-1 break-all whitespace-pre-wrap">
          {command}
        </span>
        {onEdit && !line.reply && (
          <Button
            variant="ghost"
            size="sm"
            className="h-5 px-1.5 text-xs opacity-0 group-hover:opacity-100"
            onClick={onEdit}
          >
            <PencilIcon />
            Edit
          </Button>
        )}
      </div>
      {line.pending && (
        <div className="animate-pulse text-muted-foreground">▍</div>
      )}
      {output && (
        <pre
          className={`break-words whitespace-pre-wrap ${
            isError
              ? 'text-destructive'
              : line.result?.status === 'needs_confirmation'
                ? 'text-warning'
                : bin
                  ? 'text-foreground/90'
                  : ''
          }`}
        >
          {output}
        </pre>
      )}
      {bin &&
        line.result?.status === 'error' &&
        line.result.exitCode !== undefined && (
          <div className="text-muted-foreground">
            exit {line.result.exitCode}
          </div>
        )}
    </div>
  );
};
