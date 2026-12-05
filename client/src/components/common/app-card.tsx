import type { ReactNode } from 'react';

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

type AppCardProps = {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  contentClassName?: string;
};

export const AppCard = ({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: AppCardProps) => {
  const hasHeader = !!(title || description || action);

  return (
    <Card className={className}>
      {hasHeader && (
        <CardHeader>
          {title && <CardTitle>{title}</CardTitle>}
          {description && <CardDescription>{description}</CardDescription>}
          {action && <CardAction>{action}</CardAction>}
        </CardHeader>
      )}
      {children && (
        <CardContent className={cn('space-y-3', contentClassName)}>
          {children}
        </CardContent>
      )}
    </Card>
  );
};
