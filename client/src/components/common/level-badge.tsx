import { Badge } from '@/components/ui/badge';
import type { Decision, Level } from '@/types';

type LevelBadgeProps = { level: Level; decision: Decision };

const decisionClass: Record<Decision, string> = {
  allowed: 'bg-success/15 text-success',
  unknown: 'bg-warning/15 text-warning',
  denied: 'bg-muted text-muted-foreground line-through',
};

export const LevelBadge = ({ level, decision }: LevelBadgeProps) => {
  return (
    <Badge className={decisionClass[decision]}>
      {decision === 'unknown' ? `⚠ ${level}` : level}
    </Badge>
  );
};
