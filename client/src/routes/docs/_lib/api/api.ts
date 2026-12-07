import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';
import type { DocPage, DocSummary } from '@/types';

export const listDocs = async (): Promise<DocSummary[]> => {
  try {
    const data = await api.get<DocSummary[]>('/docs');
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not load the docs');
  }
};

export const getDoc = async (slug: string): Promise<DocPage> => {
  try {
    const data = await api.get<DocPage>(`/docs/${encodeURIComponent(slug)}`);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not load this page');
  }
};
