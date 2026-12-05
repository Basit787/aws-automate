import { Link } from '@tanstack/react-router';
import { ArrowLeftIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type PageHeaderProps = {
  title: string;
  description?: string;
  showBack?: boolean;
  actions?: ReactNode;
};

export const PageHeader = ({
  title,
  description,
  showBack = false,
  actions,
}: PageHeaderProps) => {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {showBack && (
        <Link
          to="/"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" />
          Dashboard
        </Link>
      )}
      <div>
        <h1 className="text-lg font-semibold">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
};
