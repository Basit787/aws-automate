import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from '@/components/ui/sidebar';
import type { UnlockedStatus } from '@/types';

import { AccountMenu } from './account-menu';
import { NavServices } from './nav-services';
import { NavSettings } from './nav-settings';
import { NavUser } from './nav-user';

type AppSidebarProps = { status: UnlockedStatus; pathname: string };

export const AppSidebar = ({ status, pathname }: AppSidebarProps) => {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <AccountMenu status={status} />
      </SidebarHeader>
      <SidebarContent className="gap-2">
        <NavServices pathname={pathname} />
        <NavSettings accounts={status.accounts} pathname={pathname} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={status.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
};
