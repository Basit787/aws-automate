import { createFileRoute, Link } from '@tanstack/react-router';
import {
  ArrowRightIcon,
  BookOpenIcon,
  KeyRoundIcon,
  ListChecksIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { FeatureItem } from './_lib/components/feature-item';

export const Route = createFileRoute('/welcome/')({ component: Welcome });

const features = [
  {
    icon: MessageSquareIcon,
    title: 'Ask in plain words',
    text: '“Create a private bucket for logs” or “deploy this repo to Container Apps” becomes real AWS or Azure CLI commands.',
  },
  {
    icon: ListChecksIcon,
    title: 'Approve every change',
    text: 'Nothing runs until you approve a plan that lists the exact commands, per account.',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Knows your permissions',
    text: 'Reads IAM policies or Azure role assignments and only offers what each account is allowed to do.',
  },
  {
    icon: KeyRoundIcon,
    title: 'Keys stay on your machine',
    text: "Every account's keys and client secrets are encrypted with your password. The AI never sees them.",
  },
];

function Welcome() {
  const state = useStatusStore((s) => s.status?.state);

  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col items-center px-4 py-24 text-center">
      <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">
        Automate AWS and Azure
        <br />
        from one place.
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
        aws-automate is a local app that turns your requests into AWS and Azure
        CLI changes across all your accounts. It checks what each credential is
        allowed to do, shows the exact commands, and runs them only after you
        approve. Google Cloud is next.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {state === 'setup' ? (
          <Button asChild size="lg" className="rounded-full">
            <Link to="/setup">
              Get started
              <ArrowRightIcon />
            </Link>
          </Button>
        ) : (
          <Button asChild size="lg" className="rounded-full">
            <Link to="/login">
              Sign in
              <ArrowRightIcon />
            </Link>
          </Button>
        )}
        <Button asChild size="lg" variant="outline" className="rounded-full">
          <Link to="/docs">
            <BookOpenIcon />
            Docs
          </Link>
        </Button>
        <Button asChild size="lg" variant="ghost" className="rounded-full">
          <a href="http://localhost:3001/docs" target="_blank" rel="noreferrer">
            API reference
          </a>
        </Button>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Built for developers who run more than one cloud account and want one
        place to manage them.
      </p>
      <div className="mt-20 grid w-full gap-8 sm:grid-cols-2">
        {features.map((f) => (
          <FeatureItem
            key={f.title}
            icon={f.icon}
            title={f.title}
            text={f.text}
          />
        ))}
      </div>
    </div>
  );
}
