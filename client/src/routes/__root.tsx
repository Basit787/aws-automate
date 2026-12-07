import {
  createRootRoute,
  Outlet,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { AccountDialogs } from '@/components/accounts/account-dialogs';
import { AppTopbar } from '@/components/app-topbar';
import { ChatDrawer } from '@/components/chat/chat-drawer';
import { AppSidebar } from '@/components/sidebar/app-sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { useStatusStore } from '@/routes/_lib/stores/status-store';
import type { Status } from '@/types';

import '../styles.css';

export const Route = createRootRoute({ component: RootComponent });

const allowedPaths: Record<Status['state'], string[]> = {
  setup: ['/welcome', '/setup'],
  signed_out: ['/welcome', '/login'],
  locked: ['/unlock'],
  needs_account: ['/onboarding'],
  unlocked: [],
};

const homePath: Record<Exclude<Status['state'], 'unlocked'>, string> = {
  setup: '/welcome',
  signed_out: '/welcome',
  locked: '/unlock',
  needs_account: '/onboarding',
};

const gatePaths = ['/welcome', '/setup', '/login', '/unlock', '/onboarding'];

function RootComponent() {
  const status = useStatusStore((s) => s.status);
  const refresh = useStatusStore((s) => s.refresh);
  const navigate = useNavigate();
  const pathname = useRouterState({
    select: (s) => s.location.pathname.replace(/\/$/, '') || '/',
  });
  const [isChatOpen, setIsChatOpen] = useState(false);

  const isDocs = pathname === '/docs' || pathname.startsWith('/docs/');
  const isAllowed = status
    ? status.state === 'unlocked'
      ? !gatePaths.includes(pathname)
      : isDocs || allowedPaths[status.state].includes(pathname)
    : false;

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!status || isAllowed) {
      return;
    }
    navigate({
      to: status.state === 'unlocked' ? '/' : homePath[status.state],
    });
  }, [status, isAllowed, navigate]);

  if (!status) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Connecting to the local server…
      </div>
    );
  }
  if (!isAllowed) {
    return null;
  }

  if (status.state !== 'unlocked') {
    return (
      <main className="min-h-screen">
        <Outlet />
      </main>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar status={status} pathname={pathname} />
      <SidebarInset>
        <AppTopbar
          status={status}
          isChatOpen={isChatOpen}
          onToggleChat={() => setIsChatOpen((o) => !o)}
        />
        <main
          className={`flex-1 px-4 py-6 ${isChatOpen ? 'lg:pr-[440px]' : ''}`}
        >
          <Outlet />
        </main>
      </SidebarInset>
      {isChatOpen && <ChatDrawer onClose={() => setIsChatOpen(false)} />}
      <AccountDialogs />
    </SidebarProvider>
  );
}
