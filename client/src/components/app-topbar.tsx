import { MessageSquareIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { UnlockedStatus } from '@/types';

type AppTopbarProps = {
  status: UnlockedStatus;
  isChatOpen: boolean;
  onToggleChat: () => void;
};

export const AppTopbar = ({
  status,
  isChatOpen,
  onToggleChat,
}: AppTopbarProps) => {
  const active = status.accounts.find((a) => a.active);

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <span className="text-sm font-medium">{status.accountName}</span>
      <span className="font-mono text-xs text-muted-foreground">
        {status.region}
      </span>
      {active?.endpointUrl && <Badge variant="outline">local</Badge>}
      <div className="ml-auto">
        <Button onClick={onToggleChat}>
          <MessageSquareIcon />
          {isChatOpen ? 'Close chat' : 'Chat'}
        </Button>
      </div>
    </header>
  );
};
