export type DocSummary = {
  slug: string;
  title: string;
  order: number;
};

export type DocPage = DocSummary & {
  markdown: string;
};
