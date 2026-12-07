import { Link } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { CopyButton } from '@/components/common/copy-button';

type MarkdownProps = { markdown: string };

const docSlug = (href: string) => {
  const match =
    /^(?:\.{0,2}\/)*(?:docs\/)?([a-z0-9-]+|README)\.md(#.*)?$/i.exec(href);
  if (!match) {
    return null;
  }
  return {
    slug: match[1].toLowerCase(),
    hash: match[2]?.slice(1),
  };
};

const headingId = (children: ComponentProps<'h2'>['children']) => {
  return String(children)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
};

const components: Components = {
  h1: ({ children }) => (
    <h1 className="mb-4 text-2xl font-semibold tracking-tight">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2
      id={headingId(children)}
      className="mt-10 mb-3 scroll-mt-20 border-b pb-2 text-lg font-semibold"
    >
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3
      id={headingId(children)}
      className="mt-6 mb-2 scroll-mt-20 text-base font-semibold"
    >
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="my-3 text-sm leading-7 text-foreground/90">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-1 pl-6 text-sm leading-7">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-3 list-decimal space-y-1 pl-6 text-sm leading-7">
      {children}
    </ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-2 border-primary pl-4 text-sm text-muted-foreground">
      {children}
    </blockquote>
  ),
  a: ({ href = '', children }) => {
    const doc = docSlug(href);
    if (doc) {
      return (
        <Link
          to="/docs/$slug"
          params={{ slug: doc.slug }}
          hash={doc.hash}
          className="text-primary underline-offset-4 hover:underline"
        >
          {children}
        </Link>
      );
    }
    const external = /^https?:\/\//.test(href);
    return (
      <a
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noreferrer' : undefined}
        className="text-primary underline-offset-4 hover:underline"
      >
        {children}
      </a>
    );
  },
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-md border">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b bg-muted/50 px-3 py-2 font-medium">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-b px-3 py-2 align-top">{children}</td>
  ),
  hr: () => <hr className="my-8" />,
  pre: ({ children }) => <>{children}</>,
  code: ({ className, children }) => {
    const text = String(children).replace(/\n$/, '');
    if (!className && !text.includes('\n')) {
      return (
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">
          {text}
        </code>
      );
    }
    return (
      <div className="group relative my-4 rounded-md border bg-card">
        <div className="absolute top-1.5 right-1.5 opacity-0 transition-opacity group-hover:opacity-100">
          <CopyButton value={text} />
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-6">
          {text}
        </pre>
      </div>
    );
  },
};

export const Markdown = ({ markdown }: MarkdownProps) => {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {markdown}
    </ReactMarkdown>
  );
};
