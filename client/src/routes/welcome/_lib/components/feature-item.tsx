import type { LucideIcon } from 'lucide-react';

type FeatureItemProps = { icon: LucideIcon; title: string; text: string };

export const FeatureItem = ({ icon: Icon, title, text }: FeatureItemProps) => {
  return (
    <div className="space-y-2 text-left">
      <Icon className="size-5 text-primary" />
      <div className="text-sm font-semibold">{title}</div>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
};
