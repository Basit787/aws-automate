import { execFile as nodeExecFile, type ExecFileOptions } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { scrub } from './lib/scrub.js';
import type { CliResult, Command, Secrets } from './types.js';

type ExecCallback = (
  error: (Error & { code?: number | string; killed?: boolean; signal?: string }) | null,
  stdout: string,
  stderr: string,
) => void;

export type ExecFileImpl = (
  file: string,
  args: string[],
  options: ExecFileOptions & { encoding: 'utf8' },
  cb: ExecCallback,
) => { stdin?: { end(data?: string): void } | null };

export const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_BUFFER = 10 * 1024 * 1024;

let isolatedHome: string | undefined;
function getIsolatedHome(): string {
  isolatedHome ??= mkdtempSync(path.join(tmpdir(), 'aa-home-'));
  return isolatedHome;
}

@Injectable()
export class CliRunner {
  execFileImpl: ExecFileImpl = nodeExecFile as unknown as ExecFileImpl;

  buildEnv(secrets: Secrets): NodeJS.ProcessEnv {
    // a non-default Docker socket (e.g. Colima) must reach `docker build/push`
    const extra: NodeJS.ProcessEnv = {
      ...(process.env.DOCKER_HOST ? { DOCKER_HOST: process.env.DOCKER_HOST } : {}),
      ...(secrets.endpointUrl ? { AWS_ENDPOINT_URL: secrets.endpointUrl } : {}),
    };
    return {
      ...extra,
      PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
      HOME: getIsolatedHome(),
      AWS_ACCESS_KEY_ID: secrets.accessKeyId,
      AWS_SECRET_ACCESS_KEY: secrets.secretAccessKey,
      AWS_DEFAULT_REGION: secrets.region,
      AWS_PAGER: '',
    };
  }

  run(cmd: Command, secrets: Secrets): Promise<CliResult> {
    const args = [...cmd.args];
    if (cmd.bin === 'aws' && !cmd.raw && !args.includes('--output')) args.push('--output', 'json');
    return new Promise((resolve) => {
      const child = this.execFileImpl(
        cmd.bin,
        args,
        {
          env: this.buildEnv(secrets),
          cwd: cmd.cwd,
          timeout: cmd.timeoutMs ?? DEFAULT_TIMEOUT_MS,
          maxBuffer: MAX_BUFFER,
          shell: false,
          encoding: 'utf8',
          windowsHide: true,
        },
        (error, stdout, stderr) => {
          const timedOut = !!error?.killed && error.signal === 'SIGTERM';
          let exitCode = 0;
          if (error) exitCode = typeof error.code === 'number' ? error.code : 1;
          const out = scrub(stdout ?? '', secrets);
          let err = scrub(stderr ?? '', secrets);
          if (error && !err) err = scrub(error.message, secrets);
          if (timedOut) err = `Timed out after ${cmd.timeoutMs ?? DEFAULT_TIMEOUT_MS} ms. ${err}`;
          let json: unknown;
          if (cmd.bin === 'aws' && !cmd.raw && exitCode === 0 && out.trim()) {
            try {
              json = JSON.parse(out);
            } catch {
              json = undefined;
            }
          }
          resolve({ exitCode, stdout: out, stderr: err, json, timedOut });
        },
      );
      if (cmd.stdin !== undefined) child.stdin?.end(cmd.stdin);
      else child.stdin?.end();
    });
  }
}
