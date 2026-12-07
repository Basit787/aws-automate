export type Provider = 'aws' | 'azure';

export const PROVIDERS: Provider[] = ['aws', 'azure'];

/** For Azure, accessKeyId/secretAccessKey hold the service principal's client ID and secret, region the location. */
export type Secrets = {
  provider?: Provider;
  /** Azure only */
  tenantId?: string;
  /** Azure only */
  subscriptionId?: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  /** a local AWS emulator such as Floci or LocalStack, e.g. http://host.docker.internal:4566 */
  endpointUrl?: string;
};

export type Identity = {
  account: string;
  arn: string;
  type: 'user' | 'root';
};

export type Command = {
  bin: 'aws' | 'az' | 'git' | 'docker';
  args: string[];
  stdin?: string;
  cwd?: string;
  timeoutMs?: number;
  /** aws/az only: don't append `--output json` and don't parse stdout */
  raw?: boolean;
};

export type CliResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
  json?: unknown;
  timedOut: boolean;
};

export const providerOf = (secrets: Pick<Secrets, 'provider'>): Provider => secrets.provider ?? 'aws';

export function maskKeyId(id: string): string {
  return id.length <= 8 ? '••••' : `${id.slice(0, 4)}••••${id.slice(-4)}`;
}
