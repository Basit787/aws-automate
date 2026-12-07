import { Link } from '@tanstack/react-router';
import { BookOpenIcon } from 'lucide-react';

import { AppAlert } from '@/components/common/app-alert';
import { Skeleton } from '@/components/ui/skeleton';

import { useDoc, useDocs } from '../api/hook';
import { Markdown } from './markdown';

type DocsLayoutProps = { slug: string; standalone?: boolean };

export const DocsLayout = ({ slug, standalone = false }: DocsLayoutProps) => {
  const { data: docs } = useDocs();
  const { data: doc, isLoading, error } = useDoc(slug);

  return (
    <div
      className={`mx-auto flex w-full max-w-6xl gap-8 ${standalone ? 'px-4 py-10' : ''}`}
    >
      <aside className="hidden w-56 shrink-0 md:block">
        <nav className="sticky top-20 space-y-1">
          <div className="mb-3 flex items-center gap-2 px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            <BookOpenIcon className="size-3.5" />
            Documentation
          </div>
          {docs?.map((d) => (
            <Link
              key={d.slug}
              to="/docs/$slug"
              params={{ slug: d.slug }}
              className={`block rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent ${
                d.slug === slug
                  ? 'bg-accent font-medium text-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              {d.title}
            </Link>
          ))}
          {standalone && (
            <Link
              to="/"
              className="mt-4 block px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              ← Back to the app
            </Link>
          )}
        </nav>
      </aside>
      <article className="min-w-0 flex-1 pb-16">
        {isLoading && (
          <div className="space-y-3">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        )}
        {error && <AppAlert tone="destructive">{error.message}</AppAlert>}
        {doc && <Markdown markdown={doc.markdown} />}
      </article>
    </div>
  );
};
