import { Link } from '@tanstack/react-router';
import { BookOpenIcon, LayoutDashboardIcon } from 'lucide-react';

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from '@/components/ui/sidebar';
import { visibleServices } from '@/lib/perm';
import { usePermissions } from '@/routes/_lib/api/permissions/hook';
import { SERVICE_SPECS } from '@/routes/services/$service/_lib/specs';

type NavServicesProps = { pathname: string };

export const NavServices = ({ pathname }: NavServicesProps) => {
  const { data, isLoading } = usePermissions();

  const services = data ? visibleServices(data.map) : [];

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Workspace</SidebarGroupLabel>
      <SidebarMenu className="gap-1">
        <SidebarMenuItem>
          <SidebarMenuButton
            asChild
            isActive={pathname === '/' || undefined}
            tooltip="Dashboard"
          >
            <Link to="/">
              <LayoutDashboardIcon />
              <span>Dashboard</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton
            asChild
            isActive={pathname.startsWith('/docs') || undefined}
            tooltip="Docs"
          >
            <Link to="/docs">
              <BookOpenIcon />
              <span>Docs</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <SidebarGroupLabel className="mt-4">Services</SidebarGroupLabel>
      <SidebarMenu className="gap-1">
        {isLoading &&
          [1, 2, 3, 4].map((n) => <SidebarMenuSkeleton key={n} showIcon />)}
        {data &&
          services.map((id) => {
            const Icon = SERVICE_SPECS[id]?.icon;
            return (
              <SidebarMenuItem key={id}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === `/services/${id}` || undefined}
                  tooltip={data.catalog[id].name}
                >
                  <Link to="/services/$service" params={{ service: id }}>
                    {Icon && <Icon />}
                    <span>{data.catalog[id].name}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
      </SidebarMenu>
    </SidebarGroup>
  );
};
