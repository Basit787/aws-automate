import { PlanCard } from '@/components/plan/plan-card';
import { type ChatItem, useChatStore } from '@/routes/_lib/stores/chat-store';

type ChatMessageProps = { item: ChatItem };

export const ChatMessage = ({ item }: ChatMessageProps) => {
  const streaming = useChatStore((s) => s.streaming);
  const approve = useChatStore((s) => s.approve);
  const reject = useChatStore((s) => s.reject);

  if (item.kind === 'user') {
    return (
      <div className="ml-8 rounded-lg bg-primary/10 px-3 py-2 text-sm whitespace-pre-wrap">
        {item.text}
      </div>
    );
  }
  if (item.kind === 'assistant') {
    return (
      <div className="text-sm leading-relaxed whitespace-pre-wrap">
        {item.text}
      </div>
    );
  }
  if (item.kind === 'tool') {
    return (
      <div className="font-mono text-[11px] text-muted-foreground">
        {item.mutating ? '▸ preparing' : '▸ reading'} {item.name}
      </div>
    );
  }
  if (item.kind === 'error') {
    return (
      <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {item.text}
      </div>
    );
  }
  return (
    <PlanCard
      run={item.run}
      isBusy={streaming}
      onApprove={() => approve(item.run)}
      onReject={(note) => reject(item.run, note)}
    />
  );
};
