export type RobotsRules = {
  sitemaps: string[];
  groups: { uas: string[]; allow: string[]; disallow: string[] }[];
  parseError: boolean;
};

export function parseRobotsTxt(text: string): RobotsRules {
  const groups: RobotsRules['groups'] = [];
  const sitemaps: string[] = [];
  let current: RobotsRules['groups'][0] | null = null;
  let parseError = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx < 0) {
      parseError = true;
      continue;
    }
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === 'sitemap') {
      sitemaps.push(value);
      continue;
    }
    if (key === 'user-agent') {
      if (!current || current.allow.length || current.disallow.length) {
        current = { uas: [value.toLowerCase()], allow: [], disallow: [] };
        groups.push(current);
      } else {
        current.uas.push(value.toLowerCase());
      }
      continue;
    }
    if (!current) {
      current = { uas: ['*'], allow: [], disallow: [] };
      groups.push(current);
    }
    if (key === 'allow') current.allow.push(value);
    else if (key === 'disallow') current.disallow.push(value);
  }

  return { sitemaps, groups, parseError };
}

function longestMatch(path: string, patterns: string[]): number {
  let best = -1;
  for (const p of patterns) {
    if (!p) continue;
    if (path.startsWith(p) && p.length > best) best = p.length;
  }
  return best;
}

export function isAllowedByRobots(robots: RobotsRules, userAgent: string, path: string): boolean {
  const ua = userAgent.toLowerCase();
  const named = robots.groups.filter((g) => g.uas.some((u) => u !== '*' && ua.includes(u)));
  const star = robots.groups.filter((g) => g.uas.includes('*'));
  const groups = named.length ? named : star;
  if (!groups.length) return true;

  let allowLen = -1;
  let disallowLen = -1;
  for (const g of groups) {
    allowLen = Math.max(allowLen, longestMatch(path, g.allow));
    disallowLen = Math.max(disallowLen, longestMatch(path, g.disallow));
  }
  if (disallowLen < 0) return true;
  return allowLen >= disallowLen;
}
