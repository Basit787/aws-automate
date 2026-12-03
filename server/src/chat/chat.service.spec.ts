import { PlanStore } from '../actions/plan-store.js';
import type { Plan } from '../actions/types.js';
import { allCatalogActions } from '../permissions/catalog.js';
import { derivePermissionMap } from '../permissions/derive.js';
import { ANTHROPIC_MODEL, AnthropicLlmClient, toAnthropicMessages } from './llm/anthropic.client.js';
import { LlmClient, type LlmRequest, type LlmTurn } from './llm/llm.types.js';
import { toOllamaMessages } from './llm/ollama.client.js';
import { ChatService } from './chat.service.js';
import { MemoryConversationRepository } from './repositories/memory-conversation.repository.js';

const SECRET = 'very/secret+value1234567890ABCDEFG';
const identity = { account: '1', arn: 'arn:aws:iam::1:user/u', type: 'user' as const };

class FakeLlm extends LlmClient {
  readonly name = 'fake';
  requests: LlmRequest[] = [];

  constructor(private readonly script: LlmTurn[]) {
    super();
  }

  notReadyReason(): string | null {
    return null;
  }

  async complete(request: LlmRequest, onText: (d: string) => void): Promise<LlmTurn> {
    this.requests.push(structuredClone(request));
    const turn = this.script.shift() ?? { text: 'done', toolCalls: [], stop: 'end' };
    if (turn.text) {
      onText(turn.text);
    }
    return turn;
  }
}

function setup(script: LlmTurn[], decisions?: Record<string, any>) {
  const llm = new FakeLlm(script);
  const d = decisions ?? Object.fromEntries(allCatalogActions().map((a) => [a, 'allowed']));
  const map = derivePermissionMap({ identity, source: 'simulated', actionDecisions: d, probes: {} });
  const executed: Plan[] = [];
  const actions = {
    read: async () => ({ buckets: ['a'] }),
    prepare: async (action: any, input: any): Promise<Plan> => ({
      actionId: action.id,
      input,
      title: `do ${action.id}`,
      destructive: false,
      facts: [],
      steps: [{ id: 's', kind: 'write', summary: '', cmd: { bin: 'aws', args: ['x'] } }],
    }),
    execute: async (plan: Plan, onEvent: any) => {
      executed.push(plan);
      onEvent({ stepId: 's', status: 'ok' });
      return { status: 'ok', summary: 'created', outputs: {} };
    },
  };
  const permissions = { getOrRefresh: async () => map };
  const listeners: ((e: { type: string; accountId: string }) => void)[] = [];
  const vault = {
    secrets: () => ({ accessKeyId: 'AKIAABCDEFGHIJKLMNOP', secretAccessKey: SECRET, region: 'eu-west-1' }),
    activeAccount: () => ({ id: 'acc-1', name: 'prod', region: 'eu-west-1' }),
    onChange: (cb: (e: { type: string; accountId: string }) => void) => listeners.push(cb),
  };
  const repo = new MemoryConversationRepository();
  const chat = new ChatService(llm, repo, actions as any, permissions as any, new PlanStore(), vault as any);
  const events: [string, any][] = [];
  const emit = (e: string, data: any) => events.push([e, data]);
  return { chat, llm, executed, events, emit, repo, listeners };
}

const call = (id: string, name: string, input: any = {}) => ({ id, name, input });
const toolTurn = (...calls: ReturnType<typeof call>[]): LlmTurn => ({ text: '', toolCalls: calls, stop: 'tool_use' });
const lastMessage = (req: LlmRequest) => req.messages[req.messages.length - 1];

describe('ChatService', () => {
  it('runs view tools immediately and continues the loop', async () => {
    const t = setup([toolTurn(call('t1', 's3_list_buckets'))]);
    await t.chat.send('list buckets', t.emit);
    expect(t.llm.requests).toHaveLength(2);
    expect(lastMessage(t.llm.requests[1])).toMatchObject({ role: 'user', toolResults: [{ toolCallId: 't1', isError: false }] });
    expect(t.events.at(-1)![0]).toBe('done');
  });

  it('a mutating tool emits a plan and does not execute', async () => {
    const t = setup([toolTurn(call('t1', 's3_create_bucket', { bucket: 'my-bucket' }))]);
    await t.chat.send('make a bucket', t.emit);
    expect(t.executed).toHaveLength(0);
    expect(t.events.find((e) => e[0] === 'plan')).toBeDefined();
    expect(t.chat.pending).not.toBeNull();
  });

  it('approve executes, sends the tool result and continues', async () => {
    const t = setup([toolTurn(call('t1', 's3_create_bucket', { bucket: 'my-bucket' }))]);
    await t.chat.send('make a bucket', t.emit);
    await t.chat.approve(t.chat.pending!.bundleId, t.emit);
    expect(t.executed).toHaveLength(1);
    const msg = lastMessage(t.llm.requests[1]) as any;
    expect(msg.toolResults[0]).toMatchObject({ toolCallId: 't1', name: 's3_create_bucket' });
    expect(msg.toolResults[0].content).toContain('created');
  });

  it('reject sends "User rejected" as the tool result', async () => {
    const t = setup([toolTurn(call('t1', 's3_create_bucket', { bucket: 'my-bucket' }))]);
    await t.chat.send('make a bucket', t.emit);
    await t.chat.reject(t.chat.pending!.bundleId, 'wrong name', t.emit);
    expect(t.executed).toHaveLength(0);
    expect((lastMessage(t.llm.requests[1]) as any).toolResults[0].content).toContain('User rejected this plan: wrong name');
  });

  it('two mutating calls in one turn become one bundle with two items', async () => {
    const t = setup([toolTurn(call('t1', 's3_create_bucket', { bucket: 'aaa' }), call('t2', 's3_create_bucket', { bucket: 'bbb' }))]);
    await t.chat.send('two buckets', t.emit);
    expect(t.events.find((e) => e[0] === 'plan')![1].items).toHaveLength(2);
  });

  it('sending while a plan is pending auto-rejects it in the same user message as the new text', async () => {
    const t = setup([toolTurn(call('t0', 's3_list_buckets'), call('t1', 's3_create_bucket', { bucket: 'aaa' }))]);
    await t.chat.send('make a bucket', t.emit);
    await t.chat.send('actually, never mind', t.emit);
    const msg = lastMessage(t.llm.requests[1]) as any;
    expect(msg.text).toBe('actually, never mind');
    expect(msg.toolResults).toHaveLength(2);
    expect(msg.toolResults[1].content).toContain('User sent a new message instead of approving.');
    expect(t.executed).toHaveLength(0);
  });

  it('invalid tool input becomes an error result without prepare', async () => {
    const t = setup([toolTurn(call('t1', 's3_create_bucket', { bucket: 'NO' }))]);
    await t.chat.send('bad', t.emit);
    expect((lastMessage(t.llm.requests[1]) as any).toolResults[0].isError).toBe(true);
    expect(t.chat.pending).toBeNull();
  });

  it('refusal emits an error', async () => {
    const t = setup([{ text: '', toolCalls: [], stop: 'refusal' }]);
    await t.chat.send('x', t.emit);
    expect(t.events.find((e) => e[0] === 'error')).toBeDefined();
  });

  it('never sends the secret to the model and omits denied tools', async () => {
    const d: Record<string, any> = Object.fromEntries(allCatalogActions().map((a) => [a, 'allowed']));
    d['ec2:RunInstances'] = 'explicitDeny';
    const t = setup([], d);
    await t.chat.send('hi', t.emit);
    const req = t.llm.requests[0];
    expect(JSON.stringify(req)).not.toContain(SECRET);
    expect(JSON.stringify(req)).not.toContain('AKIAABCDEFGHIJKLMNOP');
    const names = req.tools.map((x) => x.name);
    expect(names).not.toContain('ec2_launch_instance');
    expect(names).toContain('ec2_list_instances');
  });

  it('persists the conversation and can reopen it', async () => {
    const t = setup([]);
    await t.chat.send('hello there', t.emit);
    const [summary] = await t.chat.list();
    expect(summary.title).toBe('hello there');
    t.chat.reset();
    const opened = await t.chat.open(summary.id);
    expect(opened.items[0]).toEqual({ kind: 'user', text: 'hello there' });
  });
});

describe('ChatService accounts', () => {
  it('switching the active account drops the pending plan and starts a new chat', async () => {
    const t = setup([toolTurn(call('t1', 's3_create_bucket', { bucket: 'my-bucket' }))]);
    await t.chat.send('make a bucket', t.emit);
    expect(t.chat.pending).not.toBeNull();
    for (const cb of t.listeners) {
      cb({ type: 'activate', accountId: 'acc-2' });
    }
    expect(t.chat.pending).toBeNull();
    expect(t.chat.current()).toBeNull();
  });

  it('names the active account in the system prompt', async () => {
    const t = setup([]);
    await t.chat.send('hi', t.emit);
    expect(t.llm.requests[0].system).toContain('Active account: prod');
  });
});

describe('LLM adapters', () => {
  const messages = [
    { role: 'user' as const, text: 'hi' },
    { role: 'assistant' as const, text: 'ok', toolCalls: [{ id: 'c1', name: 's3_list_buckets', input: {} }] },
    { role: 'user' as const, toolResults: [{ toolCallId: 'c1', name: 's3_list_buckets', content: '[]', isError: false }] },
  ];

  it('maps tool calls and results to Anthropic blocks', () => {
    const out = toAnthropicMessages(messages) as any[];
    expect(out[1].content[1]).toMatchObject({ type: 'tool_use', id: 'c1' });
    expect(out[2].content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 'c1' });
  });

  it('maps tool calls and results to Ollama messages', () => {
    const out = toOllamaMessages('sys', messages);
    expect(out.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'tool']);
    expect(out[3]).toMatchObject({ tool_name: 's3_list_buckets', content: '[]' });
  });

  it('Anthropic client sends the right model settings with strict tools', async () => {
    const requests: any[] = [];
    const fake = {
      beta: {
        messages: {
          stream: (params: any) => {
            requests.push(params);
            return { on: () => undefined, finalMessage: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'x' }] }) };
          },
        },
      },
    };
    const client = new AnthropicLlmClient(fake as any);
    const turn = await client.complete({ system: 's', messages: [{ role: 'user', text: 'hi' }], tools: [{ name: 't', description: 'd', inputSchema: { type: 'object', properties: { a: { type: 'string', minLength: 3 } } } }] }, () => undefined);
    expect(turn).toMatchObject({ text: 'x', stop: 'end' });
    expect(requests[0]).toMatchObject({ model: ANTHROPIC_MODEL, thinking: { type: 'adaptive' }, fallbacks: 'default', tool_choice: { type: 'auto' } });
    expect(requests[0].tools[0]).toMatchObject({ strict: true, input_schema: { additionalProperties: false } });
    expect(requests[0].tools[0].input_schema.properties.a.minLength).toBeUndefined();
  });
});
