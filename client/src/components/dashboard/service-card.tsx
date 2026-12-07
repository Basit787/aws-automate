import { Link } from '@tanstack/react-router';

import { AppCard } from '@/components/common/app-card';
import { LevelBadge } from '@/components/common/level-badge';
import type { Decision, Level } from '@/types';

type ServiceCardProps = {
  id: string;
  name: string;
  hasPage: boolean;
  levels: Record<Level, Decision>;
};

const levelNames: Level[] = ['view', 'create', 'edit', 'delete'];

export const ServiceCard = ({
  id,
  name,
  hasPage,
  levels,
}: ServiceCardProps) => {
  const body = (
    <AppCard
      title={name}
      action={<span className="text-xs text-muted-foreground">Open →</span>}
      className={`h-full border-l-2 border-l-transparent ${hasPage ? 'transition-colors hover:border-l-primary hover:bg-accent/60' : ''}`}
      contentClassName="flex flex-wrap gap-1.5 space-y-0"
    >
      {levelNames.map((l) => (
        <LevelBadge key={l} level={l} decision={levels[l]} />
      ))}
    </AppCard>
  );

  if (!hasPage) {
    return body;
  }
  return (
    <Link to="/services/$service" params={{ service: id }}>
      {body}
    </Link>
  );
};
