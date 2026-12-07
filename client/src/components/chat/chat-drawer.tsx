import { XIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import {
  useCurrentConversation,
  useResetChat,
} from '@/routes/_lib/api/chat/hook';
import { useChatStore } from '@/routes/_lib/stores/chat-store';

import { ChatComposer } from './chat-composer';
import { ChatHistorySelect } from './chat-history-select';
import { ChatMessage } from './chat-message';

type ChatDrawerProps = { onClose: () => void };

const suggestions = [
  'What can I do with these keys?',
  'List my S3 buckets',
  'Create a private S3 bucket for logs',
  'Deploy https://github.com/owner/repo to ECS on port 3000',
];

export const ChatDrawer = ({ onClose }: ChatDrawerProps) => {
  const items = useChatStore((s) => s.items);
  const streaming = useChatStore((s) => s.streaming);
  const send = useChatStore((s) => s.send);
  const load = useChatStore((s) => s.load);
  const { data: current } = useCurrentConversation();
  const { mutate: resetChat, isPending: isResetting } = useResetChat();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (current && !useChatStore.getState().items.length) {
      load(current.items);
    }
  }, [current, load]);

  useEffect(() => {
    if (items.length) {
      endRef.current?.scrollIntoView({ block: 'end' });
    }
  }, [items]);

  return (
    <aside className="fixed inset-0 z-30 flex flex-col bg-background sm:inset-auto sm:top-14 sm:right-0 sm:bottom-0 sm:w-[420px] sm:border-l">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <span className="text-sm font-semibold">Assistant</span>
        <div className="flex items-center gap-1">
          <ChatHistorySelect />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => resetChat()}
            disabled={streaming || isResetting}
          >
            New chat
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close chat"
          >
            <XIcon />
          </Button>
        </div>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {items.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Ask in plain words. Anything that changes the cloud is shown as a
              plan with the exact commands, and runs only when you approve it.
            </p>
            {suggestions.map((s) => (
              <Button
                key={s}
                variant="outline"
                className="h-auto w-full justify-start py-2 text-left whitespace-normal"
                onClick={() => send(s)}
              >
                {s}
              </Button>
            ))}
          </div>
        )}
        {items.map((item) => (
          <ChatMessage key={item.id} item={item} />
        ))}
        {streaming && (
          <div className="text-xs text-muted-foreground">Working…</div>
        )}
        <div ref={endRef} />
      </div>
      <ChatComposer />
    </aside>
  );
};
