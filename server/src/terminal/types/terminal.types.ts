export type TerminalCommandKind = 'read' | 'write';

export type RunCommandInput = {
  command: string;
  confirm?: boolean;
};

export type RunCommandResponse = {
  status: 'ok' | 'error' | 'needs_confirmation';
  kind: TerminalCommandKind;
  command: string;
  accountName: string;
  exitCode?: number;
  output?: string;
};

export type RunShellCommandInput = {
  instanceId: string;
  command: string;
  cwd?: string;
  confirm?: boolean;
};

export type RunShellCommandResponse = RunCommandResponse & {
  cwd?: string;
  user?: string;
  host?: string;
  home?: string;
};
