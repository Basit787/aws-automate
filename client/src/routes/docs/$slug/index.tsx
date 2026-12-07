import { createFileRoute } from '@tanstack/react-router';

import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { DocsLayout } from '../_lib/components/docs-layout';

export const Route = createFileRoute('/docs/$slug/')({ component: DocPage });

function DocPage() {
  const { slug } = Route.useParams();
  const state = useStatusStore((s) => s.status?.state);

  return <DocsLayout slug={slug} standalone={state !== 'unlocked'} />;
}
