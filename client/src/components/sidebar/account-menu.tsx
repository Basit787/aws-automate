import { Link } from '@tanstack/react-router';
import {
  CheckIcon,
  ChevronsUpDownIcon,
  CloudIcon,
  PlusIcon,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { PROVIDER_LABEL } from '@/lib/regions';
import { useActivateAccount } from '@/routes/_lib/api/accounts/hook';
import type { UnlockedStatus } from '@/types';

type AccountMenuProps = { status: UnlockedStatus };

export const AccountMenu = ({ status }: AccountMenuProps) => {
  const { mutate: activate, isPending: isSwitching } = useActivateAccount();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              disabled={isSwitching}
              className="data-[state=open]:bg-sidebar-accent"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <CloudIcon className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">
                  {status.accountName}
                </span>
                <span className="truncate font-mono text-xs text-muted-foreground">
                  {PROVIDER_LABEL[status.provider]} · {status.region}
                </span>
              </div>
              <ChevronsUpDownIcon className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-60" align="start" side="bottom">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Switch account
            </DropdownMenuLabel>
            {status.accounts.map((a) => (
              <DropdownMenuItem key={a.id} onClick={() => activate(a.id)}>
                <span className="flex-1">{a.name}</span>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {PROVIDER_LABEL[a.provider]}
                </Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  {a.endpointUrl ? 'local' : (a.identity?.account ?? '')}
                </span>
                {a.active && <CheckIcon />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings/accounts/new">
                <PlusIcon />
                Add account
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};
