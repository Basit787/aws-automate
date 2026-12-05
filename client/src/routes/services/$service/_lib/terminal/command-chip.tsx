import { PlayIcon } from 'lucide-react';

import { CopyButton } from '@/components/common/copy-button';
import { Button } from '@/components/ui/button';

type CommandChipProps = {
  label: string;
  command: string;
  copyValue: string;
  onRun?: () => void;
};

export const CommandChip = ({
  label,
  command,
  copyValue,
  onRun,
}: CommandChipProps) => {
  return (
    <div className="flex items-center gap-1 rounded-md border bg-background/60 py-0.5 pr-0.5 pl-2">
      <span className="text-xs font-medium">{label}</span>
      <code
        className="hidden max-w-56 truncate font-mono text-[11px] text-muted-foreground md:inline"
        title={command}
      >
        {command}
      </code>
      {onRun && (
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onRun}
          aria-label={`Run ${label}`}
          title="Run here"
        >
          <PlayIcon />
        </Button>
      )}
      <CopyButton value={copyValue} label="Copy for your terminal" />
    </div>
  );
};
