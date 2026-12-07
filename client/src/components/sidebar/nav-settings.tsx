import { Link } from '@tanstack/react-router';
import {
  ChevronRightIcon,
  CloudIcon,
  EyeIcon,
  KeyRoundIcon,
  PencilIcon,
  PlusIcon,
  SettingsIcon,
  ShieldIcon,
  Trash2Icon,
} from 'lucide-react';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import {
  type AccountDialogKind,
  useAccountDialogStore,
} from '@/routes/_lib/stores/account-dialog-store';
import type { AccountView } from '@/types';

type NavSettingsProps = { accounts: AccountView[]; pathname: string };

const accountActions: {
  kind: AccountDialogKind;
  label: string;
  icon: typeof EyeIcon;
  destructive?: boolean;
}[] = [
  { kind: 'view', label: 'View', icon: EyeIcon },
  { kind: 'edit', label: 'Edit', icon: PencilIcon },
  { kind: 'keys', label: 'Replace keys', icon: KeyRoundIcon },
  { kind: 'remove', label: 'Remove', icon: Trash2Icon, destructive: true },
];

export const NavSettings = ({ accounts, pathname }: NavSettingsProps) => {
  const openDialog = useAccountDialogStore((s) => s.open);

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Settings</SidebarGroupLabel>
      <SidebarMenu className="gap-1">
        <Collapsible
          asChild
          defaultOpen={pathname.startsWith('/settings/accounts')}
          className="group/collapsible"
        >
          <SidebarMenuItem>
            <CollapsibleTrigger asChild>
              <SidebarMenuButton tooltip="Cloud accounts">
                <CloudIcon />
                <span>Cloud accounts</span>
                <ChevronRightIcon className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90" />
              </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarMenuSub className="gap-1 py-1">
                <SidebarMenuSubItem>
                  <SidebarMenuSubButton
                    asChild
                    isActive={pathname === '/settings/accounts' || undefined}
                  >
                    <Link to="/settings/accounts">
                      <SettingsIcon />
                      <span>Manage accounts</span>
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
                <SidebarMenuSubItem>
                  <SidebarMenuSubButton
                    asChild
                    isActive={
                      pathname === '/settings/accounts/new' || undefined
                    }
                  >
                    <Link to="/settings/accounts/new">
                      <PlusIcon />
                      <span>Add account</span>
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
                {accounts.map((account) => (
                  <SidebarMenuSubItem
                    key={account.id}
                    className="group/account relative"
                  >
                    <SidebarMenuSubButton
                      onClick={() => openDialog('view', account)}
                      className="pr-8"
                    >
                      <span
                        className={`size-1.5 rounded-full ${account.active ? 'bg-success' : 'bg-muted-foreground/40'}`}
                      />
                      <span className="truncate">{account.name}</span>
                    </SidebarMenuSubButton>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <SidebarMenuAction showOnHover className="top-1">
                          <span className="sr-only">Account actions</span>
                          <span aria-hidden>⋯</span>
                        </SidebarMenuAction>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent side="right" align="start">
                        {accountActions
                          .filter(
                            (a) =>
                              !(a.kind === 'remove' && accounts.length === 1),
                          )
                          .map((a, i) => (
                            <div key={a.kind}>
                              {a.destructive && i > 0 && (
                                <DropdownMenuSeparator />
                              )}
                              <DropdownMenuItem
                                variant={
                                  a.destructive ? 'destructive' : 'default'
                                }
                                onClick={() => openDialog(a.kind, account)}
                              >
                                <a.icon />
                                {a.label}
                              </DropdownMenuItem>
                            </div>
                          ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            </CollapsibleContent>
          </SidebarMenuItem>
        </Collapsible>
        <SidebarMenuItem>
          <SidebarMenuButton
            asChild
            isActive={pathname === '/settings/security' || undefined}
            tooltip="Security"
          >
            <Link to="/settings/security">
              <ShieldIcon />
              <span>Security</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
};
