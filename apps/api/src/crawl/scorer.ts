import { AuditPage, IssueDraft } from './auditor';

export const SCORE_FORMULA_VERSION = 2;
export const ATTENTION_THRESHOLD = 60;

export type ScoreBreakdown = { criterion: string; delta: number; source: 'http' | 'llm' };

export type PageScoreResult = {
  seo: number;
  aiReadiness: number;
  geo: number;
  richResults: number;
  aggregate: number;
  breakdown: ScoreBreakdown[];
  formulaVersion: number;
};

export function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

const SEO_DEDUCT: Record<string, number> = {
  title_missing: 20,
  title_duplicate: 12,
  title_short: 6,
  title_long: 6,
  meta_description_missing: 12,
  meta_description_duplicate: 8,
  meta_description_short: 4,
  meta_description_long: 4,
  h1_missing: 12,
  h1_multiple: 6,
  canonical_missing: 8,
  canonical_conflict: 15,
  canonical_cross_host: 15,
  noindex: 10,
  images_missing_alt: 8,
  broken_internal_link: 8,
  orphan_page: 6,
  depth_gt_4: 8,
  excess_internal_links: 4,
  thin_content: 15,
  duplicate_content: 15,
  http_4xx: 100,
  http_5xx: 100,
};

const GEO_DEDUCT: Record<string, number> = {
  thin_content: 25,
  js_shell_suspected: 30,
  h1_missing: 15,
};

const RICH_DEDUCT: Record<string, number> = {
  json_ld_invalid: 40,
  schema_recommended_missing: 25,
};

function aggregateOf(seo: number, geo: number, rich: number): number {
  return clamp(seo * 0.5 + geo * 0.3 + rich * 0.2);
}

export function scorePage(page: AuditPage, issues: IssueDraft[]): PageScoreResult {
  const codes = new Set(issues.map((i) => i.code));
  const breakdown: ScoreBreakdown[] = [];

  let seo = 100;
  if (page.httpStatus !== 200) {
    seo = 0;
    breakdown.push({ criterion: 'http_status', delta: -100, source: 'http' });
  } else {
    for (const [code, d] of Object.entries(SEO_DEDUCT)) {
      if (!codes.has(code) || code === 'http_4xx' || code === 'http_5xx') continue;
      seo -= d;
      breakdown.push({ criterion: code, delta: -d, source: 'http' });
    }
  }

  let geo = 100;
  if (page.httpStatus !== 200) geo = 0;
  else {
    if (!page.h2.length && !page.h3.length) {
      geo -= 15;
      breakdown.push({ criterion: 'heading_structure', delta: -15, source: 'http' });
    }
    if (!page.language) {
      geo -= 5;
      breakdown.push({ criterion: 'language', delta: -5, source: 'http' });
    }
    if (!page.schemaTypes.length) {
      geo -= 10;
      breakdown.push({ criterion: 'entities', delta: -10, source: 'http' });
    }
    for (const [code, d] of Object.entries(GEO_DEDUCT)) {
      if (!codes.has(code)) continue;
      geo -= d;
      breakdown.push({ criterion: code, delta: -d, source: 'http' });
    }
  }

  let rich = 100;
  if (page.httpStatus !== 200) rich = 0;
  else {
    if (!page.schemaTypes.length && !codes.has('schema_recommended_missing')) {
      rich -= 30;
      breakdown.push({ criterion: 'json_ld_absent', delta: -30, source: 'http' });
    }
    for (const [code, d] of Object.entries(RICH_DEDUCT)) {
      if (!codes.has(code)) continue;
      rich -= d;
      breakdown.push({ criterion: code, delta: -d, source: 'http' });
    }
  }

  const seoN = clamp(seo);
  const geoN = clamp(geo);
  const richN = clamp(rich);
  return {
    seo: seoN,
    aiReadiness: geoN,
    geo: geoN,
    richResults: richN,
    aggregate: aggregateOf(seoN, geoN, richN),
    breakdown,
    formulaVersion: SCORE_FORMULA_VERSION,
  };
}

export function blendGeo(
  scored: PageScoreResult,
  llmGeo: number,
  notes: { criterion: string; delta: number }[] = [],
): PageScoreResult {
  const geo = clamp(0.5 * scored.aiReadiness + 0.5 * llmGeo);
  const breakdown: ScoreBreakdown[] = [
    ...scored.breakdown,
    { criterion: 'llm_geo', delta: geo - scored.aiReadiness, source: 'llm' },
    ...notes.map((n) => ({ criterion: n.criterion, delta: n.delta, source: 'llm' as const })),
  ];
  return {
    ...scored,
    aiReadiness: geo,
    geo,
    aggregate: aggregateOf(scored.seo, geo, scored.richResults),
    breakdown,
    formulaVersion: SCORE_FORMULA_VERSION,
  };
}

export function pageWeight(p: { pageType: string; depth: number }): number {
  return p.pageType === 'home' || p.depth === 0 ? 3 : p.depth === 1 ? 2 : 1;
}

export function weightedMean(
  pages: { pageType: string; depth: number; httpStatus: number; indexable: boolean; value: number }[],
): number | null {
  const eligible = pages.filter((p) => p.httpStatus === 200 && p.indexable);
  if (!eligible.length) return null;
  let num = 0;
  let den = 0;
  for (const p of eligible) {
    const w = pageWeight(p);
    num += p.value * w;
    den += w;
  }
  return den ? Math.round(num / den) : null;
}

export function projectScore(
  pages: { pageType: string; depth: number; httpStatus: number; indexable: boolean; aggregate: number }[],
): number | null {
  return weightedMean(pages.map((p) => ({ ...p, value: p.aggregate })));
}

export function needsAttention(seo: number, geo: number, rich: number): boolean {
  return seo < ATTENTION_THRESHOLD || geo < ATTENTION_THRESHOLD || rich < ATTENTION_THRESHOLD;
}

export function toPublicScore(score: {
  seo: number;
  aiReadiness: number;
  richResults: number;
  aggregate: number;
  breakdown: unknown;
  formulaVersion: number;
}) {
  const breakdown = Array.isArray(score.breakdown) ? score.breakdown : [];
  return {
    seo: score.seo,
    geo: score.aiReadiness,
    rich: score.richResults,
    aggregate: score.aggregate,
    breakdown,
    formulaVersion: score.formulaVersion,
    geoLlm: breakdown.some((b) => b && typeof b === 'object' && 'source' in b && b.source === 'llm'),
  };
}
