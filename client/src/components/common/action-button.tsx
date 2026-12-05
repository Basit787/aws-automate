import type { LucideIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export type ActionButtonConfig = {
  id?: string;
  label: string;
  icon?: LucideIcon;
  onClick?: () => void;
  href?: string;
  target?: '_blank';
  tooltip?: string;
  disabled?: boolean;
  hidden?: boolean;
  spinning?: boolean;
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive';
  size?: 'default' | 'sm' | 'xs';
  className?: string;
};

export const ActionButton = ({
  label,
  icon: Icon,
  onClick,
  href,
  target,
  tooltip,
  disabled,
  hidden,
  spinning,
  variant = 'outline',
  size = 'default',
  className,
}: ActionButtonConfig) => {
  if (hidden) {
    return null;
  }

  const content = (
    <>
      {Icon && <Icon className={spinning ? 'animate-spin' : ''} />}
      {label}
    </>
  );
  const button =
    href && !disabled ? (
      <Button variant={variant} size={size} className={className} asChild>
        <a href={href} target={target} rel={target ? 'noreferrer' : undefined}>
          {content}
        </a>
      </Button>
    ) : (
      <Button
        variant={variant}
        size={size}
        className={className}
        aria-label={label ? undefined : tooltip}
        onClick={onClick}
        disabled={disabled}
      >
        {content}
      </Button>
    );

  if (!tooltip) {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{button}</span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
};
