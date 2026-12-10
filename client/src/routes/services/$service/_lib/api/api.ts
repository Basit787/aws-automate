import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';
import { type SseHandler, streamSse } from '@/lib/sse';
import type { Bundle, ListObjectsResponse, StageUploadResponse } from '@/types';
import type { Row } from '../specs';

export type PrepareInput = { actionId: string; input: Record<string, unknown> };
export type ApproveInput = { bundleId: string; onEvent: SseHandler };

export const getResources = async (service: string): Promise<Row[]> => {
  try {
    const data = await api.get<{ items: Row[] }>(
      `/services/${service}/resources`,
    );
    return data.items;
  } catch (error) {
    throw toApiError(error, 'Could not load the resources');
  }
};

export const prepareAction = async ({
  actionId,
  input,
}: PrepareInput): Promise<Bundle> => {
  try {
    const data = await api.post<Bundle>(`/actions/${actionId}/prepare`, input);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not prepare the plan');
  }
};

export const rejectPlan = async (
  bundleId: string,
): Promise<{ ok: boolean }> => {
  try {
    const data = await api.post<{ ok: boolean }>(`/plans/${bundleId}/reject`);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not reject the plan');
  }
};

export const approvePlan = async ({
  bundleId,
  onEvent,
}: ApproveInput): Promise<void> => {
  try {
    await streamSse(`/plans/${bundleId}/approve`, {}, onEvent);
  } catch (error) {
    throw toApiError(error, 'Could not run the plan');
  }
};

export type RoleOptions = {
  roles: { name: string; arn: string; policies: string[] }[];
  policies: { name: string; arn: string }[];
};

export const getRoleOptions = async (
  trustedService?: string,
): Promise<RoleOptions> => {
  try {
    const data = await api.post<RoleOptions>(
      '/actions/iam_role_options/read',
      trustedService ? { trustedService } : {},
    );
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not load the IAM roles');
  }
};

export type TerminalResult = {
  status: 'ok' | 'error' | 'needs_confirmation';
  kind: 'read' | 'write';
  command: string;
  accountName: string;
  exitCode?: number;
  output?: string;
};

export type RunCommandInput = {
  command: string;
  confirm?: boolean;
};

export type RunShellCommandInput = {
  instanceId: string;
  command: string;
  cwd?: string;
  confirm?: boolean;
};

export type ShellResult = TerminalResult & {
  cwd?: string;
  user?: string;
  host?: string;
  home?: string;
};

export const runInstanceCommand = async (
  input: RunShellCommandInput,
): Promise<ShellResult> => {
  try {
    const data = await api.post<ShellResult>('/terminal/shell', input);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not run the command on the instance');
  }
};

export const runTerminalCommand = async (
  input: RunCommandInput,
): Promise<TerminalResult> => {
  try {
    const data = await api.post<TerminalResult>('/terminal/run', input);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not run the command');
  }
};

export const listS3Objects = async ({
  bucket,
  prefix,
}: {
  bucket: string;
  prefix: string;
}): Promise<ListObjectsResponse> => {
  try {
    const data = await api.get<ListObjectsResponse>('/files/s3/objects', {
      params: { bucket, prefix: prefix || undefined },
    });
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not list the files');
  }
};

export const stageUpload = async (file: File): Promise<StageUploadResponse> => {
  try {
    const data = await api.post<StageUploadResponse>(
      '/files/s3/uploads',
      file,
      {
        headers: { 'Content-Type': 'application/octet-stream' },
      },
    );
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not upload the file');
  }
};
