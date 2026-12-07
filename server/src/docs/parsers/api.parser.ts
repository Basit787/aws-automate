import type { DocPage, DocSummary } from '../types/docs.types.js';

export const toDocSummaryDto = (page: DocPage): DocSummary => ({
  slug: page.slug,
  title: page.title,
  order: page.order,
});
