import { ApiError } from './api-error';

// biome-ignore lint/suspicious/noExplicitAny: SSE payloads differ per event
export type SseHandler = (event: string, data: any) => void;

const parseData = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
};

const dispatch = (block: string, onEvent: SseHandler) => {
  let event = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) {
      event = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      data.push(line.slice(5).trimStart());
    }
  }
  if (data.length) {
    onEvent(event, parseData(data.join('\n')));
  }
};

export const streamSse = async (
  path: string,
  body: unknown,
  onEvent: SseHandler,
): Promise<void> => {
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  if (!response.ok || !response.body) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      error,
      error.error ?? `Request failed (${response.status})`,
    );
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    buffer += value ?? '';
    const blocks = buffer.split('\n\n');
    buffer = done ? '' : (blocks.pop() ?? '');
    for (const block of blocks) {
      dispatch(block, onEvent);
    }
    if (done) {
      return;
    }
  }
};
