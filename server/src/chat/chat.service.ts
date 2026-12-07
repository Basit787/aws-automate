import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ActionsService } from '../actions/actions.service.js';
import { toBundleDto } from '../actions/parsers/api.parser.js';
import { PlanStore } from '../actions/plan-store.js';
import {
  availableFor,
  getAction,
  missingPermissions,
} from '../actions/registry.js';
import { ActionError, type Plan } from '../actions/types.js';
import { PermissionsService } from '../permissions/permissions.service.js';
import { VaultService } from '../vault/vault.service.js';
import { LlmClient, type ToolResultMessage } from './llm/llm.types.js';
import {
  type ConversationDto,
  type ConversationSummaryDto,
  toConversationDto,
  toConversationSummaryDto,
} from './parsers/api.parser.js';
import {
  type ConversationRecord,
  ConversationRepository,
} from './repositories/conversation.repository.js';
import { buildSystemPrompt } from './system-prompt.js';
import { buildToolSpecs } from './tools.js';
import { toServiceError } from '../common/errors/to-service-error.js';

const MAX_TURNS = 25;
const MAX_RESULT_CHARS = 30_000;

export type ChatEmit = (event: string, data: unknown) => void;

type Pending = {
  bundleId: string;
  toolResults: ToolResultMessage[];
  calls: { id: string; name: string }[];
};

const truncate = (s: string): string =>
  s.length > MAX_RESULT_CHARS
    ? `${s.slice(0, MAX_RESULT_CHARS)}\n…(truncated)`
    : s;

const toolResult = (
  call: { id: string; name: string },
  content: unknown,
  isError = false,
): ToolResultMessage => ({
  toolCallId: call.id,
  name: call.name,
  content: truncate(
    typeof content === 'string' ? content : JSON.stringify(content, null, 1),
  ),
  isError,
});

@Injectable()
export class ChatService {
  conversation: ConversationRecord | null = null;
  pending: Pending | null = null;
  private busy = false;

  constructor(
    private readonly llm: LlmClient,
    private readonly conversations: ConversationRepository,
    private readonly actions: ActionsService,
    private readonly permissions: PermissionsService,
    private readonly plans: PlanStore,
    private readonly vault: VaultService,
  ) {
    vault.onChange((event) => {
      if (
        event.type === 'activate' ||
        event.type === 'unlock' ||
        (event.type === 'remove' &&
          this.conversation?.accountId === event.accountId)
      ) {
        this.reset();
      }
    });
  }

  current(): ConversationDto | null {
    return this.conversation ? toConversationDto(this.conversation) : null;
  }

  async list(): Promise<ConversationSummaryDto[]> {
    try {
      return (await this.conversations.list(this.vault.activeAccount().id)).map(
        toConversationSummaryDto,
      );
    } catch (error) {
      throw toServiceError(error, 'Could not list');
    }
  }

  async open(id: string): Promise<ConversationDto> {
    try {
      const conversation = await this.conversations.get(id);
      if (
        !conversation ||
        conversation.accountId !== this.vault.activeAccount().id
      ) {
        throw new NotFoundException({
          error: 'Conversation not found for this account',
        });
      }
      this.reset();
      this.conversation = conversation;
      return toConversationDto(conversation);
    } catch (error) {
      throw toServiceError(error, 'Could not open');
    }
  }

  reset(): void {
    if (this.pending) {
      this.discard(this.pending.bundleId);
    }
    this.conversation = null;
    this.pending = null;
  }

  private discard(bundleId: string): void {
    for (const item of this.plans.take(bundleId)?.items ?? []) {
      item.plan.cleanup?.().catch(() => undefined);
    }
  }

  private async guard(fn: () => Promise<void>): Promise<void> {
    const reason = this.llm.notReadyReason();
    if (reason) {
      throw new ServiceUnavailableException({ error: reason });
    }
    if (this.busy) {
      throw new ConflictException({
        error: 'Another chat turn is still running',
      });
    }
    this.busy = true;
    try {
      await fn();
    } finally {
      this.busy = false;
      if (this.conversation) {
        await this.conversations.save(this.conversation);
      }
    }
  }

  send(text: string, emit: ChatEmit): Promise<void> {
    return this.guard(async () => {
      this.conversation ??= await this.conversations.create(
        text.slice(0, 60),
        this.vault.activeAccount().id,
      );
      let toolResults: ToolResultMessage[] | undefined;
      if (this.pending) {
        const { bundleId, calls } = this.pending;
        this.discard(bundleId);
        toolResults = [
          ...this.pending.toolResults,
          ...calls.map((c) =>
            toolResult(
              c,
              'User sent a new message instead of approving.',
              true,
            ),
          ),
        ];
        this.pending = null;
        emit('skipped', { bundleId });
      }
      this.conversation.messages.push({ role: 'user', text, toolResults });
      await this.loop(emit);
    });
  }

  approve(bundleId: string, emit: ChatEmit): Promise<void> {
    return this.guard(async () => {
      if (
        !this.pending ||
        this.pending.bundleId !== bundleId ||
        !this.conversation
      ) {
        throw new NotFoundException({ error: 'No such pending plan' });
      }
      const bundle = this.plans.take(bundleId);
      const results = [...this.pending.toolResults];
      const calls = this.pending.calls;
      this.pending = null;
      if (!bundle) {
        throw new NotFoundException({ error: 'Plan expired' });
      }

      for (let index = 0; index < bundle.items.length; index++) {
        const item = bundle.items[index];
        const call = calls.find((c) => c.id === item.toolUseId) ?? {
          id: item.toolUseId ?? '',
          name: item.plan.actionId,
        };
        const result = await this.actions.execute(item.plan, (e) =>
          emit('step', { bundleId, index, ...e }),
        );
        if (result.status === 'needs_approval') {
          const rest = bundle.items.slice(index + 1);
          const next = this.plans.create([
            { toolUseId: item.toolUseId, plan: result.plan },
            ...rest,
          ]);
          this.pending = { bundleId: next.id, toolResults: results, calls };
          emit('plan', {
            reason:
              'Something changed since you approved. Please review the updated plan.',
            ...toBundleDto(next),
          });
          emit('done', { awaiting: next.id });
          return;
        }
        emit('result', {
          bundleId,
          index,
          status: result.status,
          summary: result.status === 'ok' ? result.summary : undefined,
          error: result.status === 'error' ? result.error : undefined,
        });
        if (result.status === 'ok') {
          results.push(
            toolResult(call, {
              status: 'ok',
              summary: result.summary,
              outputs: result.outputs,
            }),
          );
          continue;
        }
        results.push(
          toolResult(
            call,
            {
              status: 'error',
              failedStep: result.failedStep,
              error: result.error,
              completedSteps: result.completed,
            },
            true,
          ),
        );
        for (const skipped of bundle.items.slice(index + 1)) {
          skipped.plan.cleanup?.().catch(() => undefined);
          const skippedCall = calls.find((c) => c.id === skipped.toolUseId) ?? {
            id: skipped.toolUseId ?? '',
            name: skipped.plan.actionId,
          };
          results.push(
            toolResult(
              skippedCall,
              'Not run because an earlier approved action failed.',
              true,
            ),
          );
        }
        break;
      }
      this.conversation.messages.push({ role: 'user', toolResults: results });
      await this.loop(emit);
    });
  }

  reject(
    bundleId: string,
    note: string | undefined,
    emit: ChatEmit,
  ): Promise<void> {
    return this.guard(async () => {
      if (
        !this.pending ||
        this.pending.bundleId !== bundleId ||
        !this.conversation
      ) {
        throw new NotFoundException({ error: 'No such pending plan' });
      }
      const { toolResults, calls } = this.pending;
      this.discard(bundleId);
      this.pending = null;
      const msg = `User rejected this plan${note ? `: ${note}` : '.'}`;
      this.conversation.messages.push({
        role: 'user',
        toolResults: [
          ...toolResults,
          ...calls.map((c) => toolResult(c, msg, true)),
        ],
      });
      await this.loop(emit);
    });
  }

  private async loop(emit: ChatEmit): Promise<void> {
    const conversation = this.conversation!;
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const map = await this.permissions.getOrRefresh();
      const turnResult = await this.llm.complete(
        {
          system: buildSystemPrompt(map, this.vault.activeAccount()),
          messages: conversation.messages,
          tools: buildToolSpecs(availableFor(map)),
        },
        (delta) => emit('text', { delta }),
      );
      conversation.messages.push({
        role: 'assistant',
        text: turnResult.text,
        toolCalls: turnResult.toolCalls,
        raw: turnResult.raw,
      });

      if (turnResult.stop === 'refusal') {
        emit('error', { error: 'The model declined this request.' });
        emit('done', {});
        return;
      }
      if (turnResult.stop === 'max_tokens') {
        emit('error', {
          error: 'The reply was cut off (output limit reached).',
        });
        emit('done', {});
        return;
      }
      if (turnResult.stop === 'pause') {
        continue;
      }
      if (turnResult.stop !== 'tool_use' || !turnResult.toolCalls.length) {
        emit('done', {});
        return;
      }

      const results: ToolResultMessage[] = [];
      const planItems: { toolUseId: string; plan: Plan }[] = [];
      for (const call of turnResult.toolCalls) {
        const action = getAction(call.name);
        if (!action) {
          results.push(toolResult(call, `Unknown tool ${call.name}`, true));
          continue;
        }
        const missing = missingPermissions(action, map);
        if (missing.length) {
          results.push(
            toolResult(
              call,
              `Not allowed by the user's cloud permissions. Missing: ${missing.join(', ')}`,
              true,
            ),
          );
          continue;
        }
        const parsed = action.inputSchema.safeParse(call.input ?? {});
        if (!parsed.success) {
          results.push(
            toolResult(
              call,
              `Invalid input: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
              true,
            ),
          );
          continue;
        }
        emit('tool', {
          id: call.id,
          name: call.name,
          mutating: action.mutating,
        });
        try {
          if (action.mutating) {
            planItems.push({
              toolUseId: call.id,
              plan: await this.actions.prepare(action, parsed.data),
            });
          } else {
            results.push(
              toolResult(call, await this.actions.read(action, parsed.data)),
            );
          }
        } catch (e) {
          results.push(
            toolResult(
              call,
              e instanceof ActionError
                ? e.message
                : `Failed: ${(e as Error).message}`,
              true,
            ),
          );
        }
      }

      if (planItems.length) {
        const bundle = this.plans.create(planItems);
        this.pending = {
          bundleId: bundle.id,
          toolResults: results,
          calls: turnResult.toolCalls.filter((c) =>
            planItems.some((p) => p.toolUseId === c.id),
          ),
        };
        emit('plan', toBundleDto(bundle));
        emit('done', { awaiting: bundle.id });
        return;
      }
      conversation.messages.push({ role: 'user', toolResults: results });
    }
    emit('error', { error: 'Stopped after too many steps.' });
    emit('done', {});
  }
}
