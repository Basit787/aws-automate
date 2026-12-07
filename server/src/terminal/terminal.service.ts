import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import {
  azCommandKind,
  validateAzRawArgs,
} from '../actions/definitions/azure/fallback.js';
import { validateRawArgs } from '../actions/definitions/fallback.js';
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
} from './types/terminal.types.js';
import { toServiceError } from '../common/errors/to-service-error.js';

const MAX_OUTPUT = 200_000;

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
      const args = splitCommandLine(input.command.trim(), bin);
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
}
