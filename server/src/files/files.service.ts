import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream, mkdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Injectable } from '@nestjs/common';
import { UPLOAD_DIR } from '../actions/definitions/s3.js';
import { ActionError } from '../actions/types.js';
import { CliRunner } from '../aws/cli-runner.js';
import type { CliResult } from '../aws/types.js';
import { toServiceError } from '../common/errors/to-service-error.js';
import { VaultService } from '../vault/vault.service.js';
import type {
  DownloadedObject,
  GetObjectInput,
  ListObjectsInput,
  ListObjectsResponse,
  StageUploadResponse,
} from './types/files.types.js';

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
const LIST_TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 300_000;

type ListObjectsOutput = {
  CommonPrefixes?: { Prefix: string }[];
  Contents?: { Key: string; Size: number; LastModified: string }[];
};

type GetObjectOutput = {
  ContentType?: string;
};

@Injectable()
export class FilesService {
  private readonly workDir = path.join(tmpdir(), 'aa-files');

  constructor(
    private readonly vault: VaultService,
    private readonly cli: CliRunner,
  ) {
    mkdirSync(this.workDir, { recursive: true });
    mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  /** Saves an upload on the server only; s3_upload_object puts it into S3 after the plan is approved. */
  async stage(body: Readable): Promise<StageUploadResponse> {
    const temp = path.join(UPLOAD_DIR, `${randomUUID()}.part`);
    try {
      const { hash: uploadId, size } = await this.writeWithLimit(body, temp);
      renameSync(temp, path.join(UPLOAD_DIR, uploadId));
      return { uploadId, size };
    } catch (error) {
      rmSync(temp, { force: true });
      throw toServiceError(error, 'Could not stage the upload');
    }
  }

  async listObjects(input: ListObjectsInput): Promise<ListObjectsResponse> {
    try {
      const args = [
        's3api',
        'list-objects-v2',
        '--bucket',
        input.bucket,
        '--delimiter',
        '/',
        '--max-items',
        '1000',
      ];
      if (input.prefix) {
        args.push('--prefix', input.prefix);
      }

      const res = await this.aws(args, LIST_TIMEOUT_MS);
      if (res.exitCode !== 0) {
        throw new ActionError(
          `Listing ${input.bucket} failed: ${res.stderr.trim()}`,
        );
      }

      const out = (res.json ?? {}) as ListObjectsOutput;
      const prefixes = (out.CommonPrefixes ?? []).map((p) => p.Prefix);
      const objects = (out.Contents ?? [])
        .filter((o) => o.Key !== input.prefix)
        .map((o) => ({ key: o.Key, size: o.Size, modified: o.LastModified }));
      return { prefixes, objects };
    } catch (error) {
      throw toServiceError(error, 'Could not list objects');
    }
  }

  async download(input: GetObjectInput): Promise<DownloadedObject> {
    const file = path.join(this.workDir, randomUUID());
    try {
      const args = [
        's3api',
        'get-object',
        '--bucket',
        input.bucket,
        '--key',
        input.key,
        file,
      ];

      const res = await this.aws(args, DOWNLOAD_TIMEOUT_MS);
      if (res.exitCode !== 0) {
        throw new ActionError(
          `Downloading ${input.key} failed: ${res.stderr.trim()}`,
        );
      }

      const out = (res.json ?? {}) as GetObjectOutput;
      return {
        file,
        name: path.posix.basename(input.key),
        contentType: out.ContentType ?? 'application/octet-stream',
      };
    } catch (error) {
      rmSync(file, { force: true });
      throw toServiceError(error, 'Could not download the object');
    }
  }

  /** Runs one AWS CLI read in the active account. */
  private aws(args: string[], timeoutMs: number): Promise<CliResult> {
    const account = this.vault.activeAccount();
    return this.cli.run(
      { bin: 'aws', args, timeoutMs },
      this.vault.secretsFor(account.id),
    );
  }

  /** Streams the body to a file, hashing it and refusing anything over the size cap. */
  private async writeWithLimit(
    body: Readable,
    file: string,
  ): Promise<{ hash: string; size: number }> {
    const hash = createHash('sha256');
    let size = 0;

    const limit = async function* (chunks: AsyncIterable<Buffer>) {
      for await (const chunk of chunks) {
        size += chunk.length;
        if (size > MAX_UPLOAD_BYTES) {
          throw new ActionError(
            'Files over 100 MB are not supported here; use the terminal or the AWS CLI.',
          );
        }
        hash.update(chunk);
        yield chunk;
      }
    };

    await pipeline(body, limit, createWriteStream(file));
    return { hash: hash.digest('hex'), size };
  }
}
