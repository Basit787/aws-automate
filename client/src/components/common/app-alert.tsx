import { CircleAlertIcon, InfoIcon, TriangleAlertIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

type Tone = 'info' | 'warning' | 'destructive';

type AppAlertProps = {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  className?: string;
};

const icons: Record<Tone, ReactNode> = {
  info: <InfoIcon />,
  warning: <TriangleAlertIcon />,
  destructive: <CircleAlertIcon />,
};

const toneClass: Record<Tone, string> = {
  info: '',
  warning:
    'border-warning/40 text-warning *:data-[slot=alert-description]:text-warning/90',
  destructive: '',
};

export const AppAlert = ({
  tone = 'info',
  title,
  children,
  className,
}: AppAlertProps) => {
  return (
    <Alert
      variant={tone === 'destructive' ? 'destructive' : 'default'}
      className={cn(toneClass[tone], className)}
    >
      {icons[tone]}
      {title && <AlertTitle>{title}</AlertTitle>}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
};
