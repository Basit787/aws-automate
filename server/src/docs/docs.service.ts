import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { toServiceError } from '../common/errors/to-service-error.js';
import type { DocPage } from './types/docs.types.js';

const SLUG = /^[a-z0-9-]+$/;
export const README_SLUG = 'readme';

/** `---\ntitle: X\norder: 2\n---` at the top of a file; the first `# heading` is the fallback title. */
export function parseDoc(slug: string, raw: string): DocPage {
  let markdown = raw.replace(/\r\n/g, '\n');
  const meta: Record<string, string> = {};
  const front = /^---\n([\s\S]*?)\n---\n?/.exec(markdown);
  if (front) {
    for (const line of front[1].split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    markdown = markdown.slice(front[0].length);
  }
  const heading = /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim();
  return {
    slug,
    title: meta.title ?? heading ?? slug,
    order: Number(meta.order ?? (slug === README_SLUG ? 0 : 100)),
    markdown,
  };
}

@Injectable()
export class DocsService {
  constructor(private readonly config: ConfigService) {}

  private dir(): string {
    return path.resolve(this.config.getOrThrow<string>('DOCS_DIR'));
  }

  private async load(slug: string): Promise<DocPage | null> {
    const file =
      slug === README_SLUG
        ? path.resolve(this.config.getOrThrow<string>('README_PATH'))
        : path.join(this.dir(), `${slug}.md`);
    const raw = await readFile(file, 'utf8').catch(() => null);
    return raw === null ? null : parseDoc(slug, raw);
  }

  async list(): Promise<DocPage[]> {
    try {
      const files = await readdir(this.dir()).catch(() => [] as string[]);
      const slugs = [
        README_SLUG,
        ...files
          .filter((f) => f.endsWith('.md'))
          .map((f) => f.slice(0, -3))
          .filter((s) => SLUG.test(s) && s !== README_SLUG),
      ];
      const pages = await Promise.all(slugs.map((s) => this.load(s)));
      return pages
        .filter((p): p is DocPage => !!p)
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    } catch (error) {
      throw toServiceError(error, 'Could not list the docs');
    }
  }

  async get(slug: string): Promise<DocPage> {
    try {
      // the slug becomes a file name: only plain names inside DOCS_DIR
      const page = SLUG.test(slug) ? await this.load(slug) : null;
      if (!page) {
        throw new NotFoundException({ error: 'Doc not found' });
      }
      return page;
    } catch (error) {
      throw toServiceError(error, 'Could not read the doc');
    }
  }
}
