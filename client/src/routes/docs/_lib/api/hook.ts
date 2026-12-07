import { useQuery } from '@tanstack/react-query';

import { getDoc, listDocs } from './api';

export const useDocs = () => {
  return useQuery({ queryKey: ['docs'], queryFn: listDocs, staleTime: 60_000 });
};

export const useDoc = (slug: string) => {
  return useQuery({
    queryKey: ['docs', slug],
    queryFn: () => getDoc(slug),
    staleTime: 60_000,
  });
};
