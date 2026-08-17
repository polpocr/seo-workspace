export type CrawlConfig = {
  startUrl: string;
  maxPages: number;
  respectRobots: boolean;
  includePaths: string[];
  excludePaths: string[];
  includeSubdomains: boolean;
  userAgent: string;
  timeoutMs: number;
  concurrency: number;
  delayMs: number;
  allowPrivate: boolean;
  maxBytes: number;
};

export type FetchedPage = {
  url: string;
  finalUrl: string;
  httpStatus: number;
  redirectChain: string[];
  html: string;
  htmlSize: number;
  depth: number;
  discoveredFrom: string;
  fetchError?: string;
};

export const DEFAULT_CRAWL: Pick<
  CrawlConfig,
  'timeoutMs' | 'concurrency' | 'delayMs' | 'maxBytes' | 'userAgent'
> = {
  timeoutMs: 10_000,
  concurrency: 2,
  delayMs: 300,
  maxBytes: 2_000_000,
  userAgent: 'SEOWorkspaceBot/1.0',
};
