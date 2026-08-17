export type OverallTone = 'empty' | 'critical' | 'warn' | 'ok' | 'good';

export type OverallStatus = { label: string; tone: OverallTone };

export function overallStatus(
  seo: number | null,
  geo: number | null,
  criticalCount: number,
): OverallStatus {
  if (seo == null || geo == null) return { label: 'Sin datos', tone: 'empty' };
  const floor = Math.min(seo, geo);
  if (criticalCount > 0 || floor < 40) return { label: 'Crítico', tone: 'critical' };
  if (floor < 60) return { label: 'Regular', tone: 'warn' };
  if (floor < 80) return { label: 'Bueno', tone: 'ok' };
  return { label: 'Excelente', tone: 'good' };
}

export function sparklineScores(rows: { projectScore: number | null }[]): number[] {
  return rows.map((r) => r.projectScore).filter((n): n is number => n != null);
}

export function trendDelta(scores: number[]): number | null {
  if (scores.length < 2) return null;
  return scores[scores.length - 1]! - scores[scores.length - 2]!;
}

function issueKey(code: string, url: string): string {
  return `${code}|${url}`;
}

/** ponytail: O(n) set scan; fine under crawl page cap. SQL anti-join if we store 10k+ issues. */
export function improvementsCount(
  previous: { code: string; url: string }[],
  current: { code: string; url: string }[],
): number {
  const curr = new Set(current.map((i) => issueKey(i.code, i.url)));
  let n = 0;
  for (const i of previous) {
    if (!curr.has(issueKey(i.code, i.url))) n++;
  }
  return n;
}
