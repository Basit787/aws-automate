import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import {
  azCommandKind,
  validateAzRawArgs,
} from '../actions/definitions/azure/fallback.js';
import { validateRawArgs } from '../actions/definitions/fallback.js';
import { quote } from '../actions/lib/format.js';
import { AuditRepository } from '../actions/repositories/audit.repository.js';
import { ActionError } from '../actions/types.js';
import { CliRunner } from '../aws/cli-runner.js';
import { providerOf } from '../aws/types.js';
import { VaultService } from '../vault/vault.service.js';
import {
  assertSafeLocalPaths,
  commandKind,
  splitCommandLine,
} from './lib/command-line.js';
import type {
  RunCommandInput,
  RunCommandResponse,
  RunShellCommandInput,
  RunShellCommandResponse,
} from './types/terminal.types.js';
import { toServiceError } from '../common/errors/to-service-error.js';

const MAX_OUTPUT = 200_000;
const CWD_MARKER = '__AA_CWD__';
const SCRIPT_END = '__AA_SCRIPT_END__';
const SHELL_TIMEOUT_MS = 120_000;
const SSM_PENDING = ['Pending', 'InProgress', 'Delayed'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

@Injectable()
export class TerminalService {
  private readonly workDir = path.join(tmpdir(), 'aa-terminal');

  constructor(
    private readonly vault: VaultService,
    private readonly cli: CliRunner,
    private readonly audit: AuditRepository,
  ) {
    mkdirSync(this.workDir, { recursive: true });
  }

  async run(input: RunCommandInput): Promise<RunCommandResponse> {
    try {
      const account = this.vault.activeAccount();
      const bin = providerOf(account) === 'azure' ? 'az' : 'aws';
      const parsed = splitCommandLine(input.command.trim(), bin);
      // an emulator account already sends its endpoint, so a pasted --endpoint-url is dropped instead of refused
      const args = account.endpointUrl
        ? parsed.filter(
            (a, i) =>
              !/^--endpoint-url(=|$)/.test(a) &&
              parsed[i - 1] !== '--endpoint-url',
          )
        : parsed;
      try {
        if (bin === 'az') {
          validateAzRawArgs(args);
        } else {
          validateRawArgs(args);
        }
      } catch (error) {
        if (
          error instanceof ActionError &&
          error.message.startsWith('Unknown')
        ) {
          throw new ActionError(
            `${error.message} This terminal runs AWS CLI commands, e.g. "s3 ls" or "ec2 describe-instances".`,
          );
        }
        throw error;
      }
      assertSafeLocalPaths(args, bin);
      const kind = bin === 'az' ? azCommandKind(args) : commandKind(args);
      const command = [bin, ...args].join(' ');
      if (kind === 'write' && !input.confirm) {
        return {
          status: 'needs_confirmation',
          kind,
          command,
          accountName: account.name,
        };
      }
      const res = await this.cli.run(
        { bin, args, raw: true, cwd: this.workDir, timeoutMs: 120_000 },
        this.vault.secretsFor(account.id),
      );
      if (kind === 'write') {
        await this.audit.append({
          accountId: account.id,
          accountName: account.name,
          actionId: 'terminal',
          planTitle: 'Terminal command',
          stepId: 'terminal',
          cmd: [bin, ...args],
          exitCode: res.exitCode,
        });
      }
      const output = (
        res.exitCode === 0 ? res.stdout : `${res.stdout}\n${res.stderr}`
      ).trim();
      return {
        status: res.exitCode === 0 ? 'ok' : 'error',
        kind,
        command,
        accountName: account.name,
        exitCode: res.exitCode,
        output:
          output.length > MAX_OUTPUT
            ? `${output.slice(0, MAX_OUTPUT)}\n…(truncated)`
            : output,
      };
    } catch (error) {
      throw toServiceError(error, 'Could not run');
    }
  }

  async shell(input: RunShellCommandInput): Promise<RunShellCommandResponse> {
    try {
      const account = this.vault.activeAccount();
      if (providerOf(account) === 'azure') {
        throw new ActionError(
          'The instance shell is only for AWS EC2 instances.',
        );
      }
      const command = input.command.trim();
      if (!input.confirm) {
        return {
          status: 'needs_confirmation',
          kind: 'write',
          command,
          accountName: account.name,
        };
      }
      const secrets = this.vault.secretsFor(account.id);
      // the marker line carries user, host, home and working directory back, so `cd` persists and the prompt matches the instance
      const commands = [
        'export HOME="${HOME:-/root}"',
        '__aa_f=$(mktemp)',
        `cat > "$__aa_f" <<'${SCRIPT_END}'`,
        input.cwd ? `cd ${quote(input.cwd)} 2>/dev/null` : 'cd 2>/dev/null',
        'if [ -x /usr/lib/command-not-found ]; then command_not_found_handle() { /usr/lib/command-not-found -- "$1"; return 127; }; fi',
        // SSM has no TTY, so ls prints one name per line; a plain ls gets terminal-style columns
        /^ls(\s[^|><;&`$]*)?$/.test(command)
          ? `COLUMNS=100 ls -C${command.slice(2)}`
          : command,
        '__aa_rc=$?',
        `printf '\\n${CWD_MARKER}%s\\t%s\\t%s\\t%s\\n' "$(id -un)" "$(hostname)" "$HOME" "$(pwd)"`,
        'exit $__aa_rc',
        SCRIPT_END,
        // bash like an Ubuntu terminal, stderr interleaved with stdout; stdin is empty because nothing can answer prompts
        'if command -v bash >/dev/null 2>&1; then bash "$__aa_f" </dev/null 2>&1; else sh "$__aa_f" </dev/null 2>&1; fi',
        '__aa_rc=$?',
        'rm -f "$__aa_f"',
        'exit $__aa_rc',
      ];
      const args = [
        'ssm',
        'send-command',
        '--instance-ids',
        input.instanceId,
        '--document-name',
        'AWS-RunShellScript',
        '--parameters',
        JSON.stringify({ commands, executionTimeout: ['120'] }),
      ];
      const sent = await this.cli.run({ bin: 'aws', args }, secrets);
      await this.audit.append({
        accountId: account.id,
        accountName: account.name,
        actionId: 'terminal',
        planTitle: `Instance shell on ${input.instanceId}`,
        stepId: 'ssm-shell',
        cmd: ['aws', ...args],
        exitCode: sent.exitCode,
      });
      const commandId = (sent.json as { Command?: { CommandId?: string } })
        ?.Command?.CommandId;
      if (sent.exitCode !== 0 || !commandId) {
        return {
          status: 'error',
          kind: 'write',
          command,
          accountName: account.name,
          exitCode: sent.exitCode,
          output: `${sent.stderr.trim()}\nThe instance must run the SSM agent with an instance role that allows Systems Manager (AmazonSSMManagedInstanceCore).`,
          cwd: input.cwd,
        };
      }
      const deadline = Date.now() + SHELL_TIMEOUT_MS;
      let invocation: {
        Status?: string;
        ResponseCode?: number;
        StandardOutputContent?: string;
        StandardErrorContent?: string;
      } = {};
      while (Date.now() < deadline) {
        await sleep(1000);
        const res = await this.cli.run(
          {
            bin: 'aws',
            args: [
              'ssm',
              'get-command-invocation',
              '--command-id',
              commandId,
              '--instance-id',
              input.instanceId,
            ],
          },
          secrets,
        );
        if (res.exitCode !== 0) {
          if (/InvocationDoesNotExist/.test(res.stderr)) {
            continue;
          }
          throw new ActionError(
            res.stderr.trim() || 'Could not read the command output',
          );
        }
        invocation = res.json as typeof invocation;
        if (!SSM_PENDING.includes(invocation.Status ?? '')) {
          break;
        }
      }
      const stdout = invocation.StandardOutputContent ?? '';
      const at = stdout.lastIndexOf(`\n${CWD_MARKER}`);
      const [user, host, home, cwd] =
        at >= 0
          ? stdout
              .slice(at + CWD_MARKER.length + 1)
              .trim()
              .split('\t')
          : [];
      const output = [
        at >= 0 ? stdout.slice(0, at) : stdout,
        invocation.StandardErrorContent ?? '',
      ]
        .join('\n')
        // errors name the temp script file; an Ubuntu terminal names the shell
        .replace(/^\/tmp\/tmp\.\w+: (line )?\d+: /gm, (_m, line) =>
          line ? 'bash: ' : 'sh: ',
        )
        .trim();
      const finished = invocation.Status === 'Success';
      return {
        status: finished ? 'ok' : 'error',
        kind: 'write',
        command,
        accountName: account.name,
        exitCode: invocation.ResponseCode,
        output: SSM_PENDING.includes(invocation.Status ?? '')
          ? `${output}\nStill running after ${SHELL_TIMEOUT_MS / 1000}s; the output above is partial.`.trim()
          : output,
        cwd: cwd ?? input.cwd,
        user,
        host,
        home,
      };
    } catch (error) {
      throw toServiceError(error, 'Could not run on the instance');
    }
  }
}
