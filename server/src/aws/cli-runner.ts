import { execFile as nodeExecFile, type ExecFileOptions } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { scrub } from './lib/scrub.js';
import { type CliResult, type Command, type Secrets, providerOf } from './types.js';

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

const NEEDS_LOGIN = /az login|AADSTS700082|refresh token has expired|No subscription found/i;

// one az config dir per service principal + subscription, so accounts never share a login
function azureConfigDir(secrets: Secrets): string {
  const id = createHash('sha256')
    .update([secrets.tenantId, secrets.accessKeyId, secrets.secretAccessKey, secrets.subscriptionId].join('\0'))
    .digest('hex')
    .slice(0, 16);
  return path.join(getIsolatedHome(), '.azure-accounts', id);
}

@Injectable()
export class CliRunner {
  execFileImpl: ExecFileImpl = nodeExecFile as unknown as ExecFileImpl;
  private readonly azureLogins = new Map<string, Promise<CliResult>>();

  buildEnv(secrets: Secrets): NodeJS.ProcessEnv {
    // a non-default Docker socket (e.g. Colima) must reach `docker build/push`
    const docker: NodeJS.ProcessEnv = process.env.DOCKER_HOST ? { DOCKER_HOST: process.env.DOCKER_HOST } : {};
    if (providerOf(secrets) === 'azure') {
      return {
        ...docker,
        // extensions such as containerapp are installed once in the image, not per account
        ...(process.env.AZURE_EXTENSION_DIR ? { AZURE_EXTENSION_DIR: process.env.AZURE_EXTENSION_DIR } : {}),
        PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
        HOME: getIsolatedHome(),
        AZURE_CONFIG_DIR: azureConfigDir(secrets),
        AZURE_CORE_COLLECT_TELEMETRY: 'false',
        AZURE_CORE_ONLY_SHOW_ERRORS: 'true',
        AZURE_CORE_NO_COLOR: 'true',
        AZURE_CORE_LOGIN_EXPERIENCE_V2: 'off',
        AZURE_EXTENSION_USE_DYNAMIC_INSTALL: 'no',
      };
    }
    const extra: NodeJS.ProcessEnv = {
      ...docker,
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

  async run(cmd: Command, secrets: Secrets): Promise<CliResult> {
    if (cmd.bin !== 'az') return this.exec(cmd, secrets);
    const login = await this.azureLogin(secrets);
    if (login.exitCode !== 0) return login;
    const res = await this.exec(cmd, secrets);
    if (res.exitCode === 0 || !NEEDS_LOGIN.test(res.stderr)) return res;
    // the cached token is gone (e.g. the temp folder was cleaned): sign in again once
    this.azureLogins.delete(azureConfigDir(secrets));
    const again = await this.azureLogin(secrets);
    return again.exitCode !== 0 ? again : this.exec(cmd, secrets);
  }

  /** Sign the service principal in once per config dir and pin the account's subscription. */
  private azureLogin(secrets: Secrets): Promise<CliResult> {
    const dir = azureConfigDir(secrets);
    let pending = this.azureLogins.get(dir);
    if (!pending) {
      pending = (async () => {
        const login = await this.exec(
          {
            bin: 'az',
            args: [
              'login',
              '--service-principal',
              '--username',
              secrets.accessKeyId,
              '--password',
              secrets.secretAccessKey,
              '--tenant',
              secrets.tenantId ?? '',
              '--allow-no-subscriptions',
            ],
            timeoutMs: 60_000,
          },
          secrets,
        );
        if (login.exitCode !== 0 || !secrets.subscriptionId) return login;
        return this.exec({ bin: 'az', args: ['account', 'set', '--subscription', secrets.subscriptionId] }, secrets);
      })();
      this.azureLogins.set(dir, pending);
      pending.then(
        (res) => res.exitCode !== 0 && this.azureLogins.delete(dir),
        () => this.azureLogins.delete(dir),
      );
    }
    return pending;
  }

  private exec(cmd: Command, secrets: Secrets): Promise<CliResult> {
    const args = [...cmd.args];
    const cloudCli = cmd.bin === 'aws' || cmd.bin === 'az';
    if (cloudCli && !cmd.raw && !args.includes('--output') && !args.includes('-o')) args.push('--output', 'json');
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
          if (cloudCli && !cmd.raw && exitCode === 0 && out.trim()) {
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
