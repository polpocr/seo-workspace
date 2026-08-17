import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blendGeo, clamp, scorePage, SCORE_FORMULA_VERSION } from './scorer';
import { parseLlmGeoJson } from './llm-geo';
import { AuditPage } from './auditor';

function page(over: Partial<AuditPage> = {}): AuditPage {
  return {
    url: 'https://ex.com/',
    finalUrl: 'https://ex.com/',
    httpStatus: 200,
    redirectChain: [],
    title: 'Inicio',
    metaDescription: 'desc',
    canonical: 'https://ex.com/',
    metaRobots: '',
    h1: ['Inicio'],
    h2: ['Seccion'],
    h3: [],
    language: 'es',
    outLinks: [],
    images: [],
    jsonLdValid: true,
    schemaTypes: ['Organization'],
    wordCount: 400,
    textHash: 'x',
    jsShell: false,
    indexable: true,
    pageType: 'home',
    depth: 0,
    reachableFromHome: true,
    discoveredFrom: '',
    fetchError: null,
    ...over,
  };
}

test('scorePage expone geo alias de aiReadiness', () => {
  const s = scorePage(page(), []);
  assert.equal(s.geo, s.aiReadiness);
  assert.equal(s.formulaVersion, SCORE_FORMULA_VERSION);
});

test('blendGeo 50/50 y recálculo de aggregate', () => {
  const h = scorePage(page(), []);
  const blended = blendGeo(h, 0);
  assert.equal(blended.geo, clamp(0.5 * h.geo));
  assert.equal(blended.aiReadiness, blended.geo);
  assert.ok(blended.breakdown.some((b) => b.source === 'llm' && b.criterion === 'llm_geo'));
  assert.equal(blended.aggregate, clamp(blended.seo * 0.5 + blended.geo * 0.3 + blended.richResults * 0.2));
});

test('parseLlmGeoJson extrae geo y notes', () => {
  const r = parseLlmGeoJson('```json\n{"geo": 72.4, "notes": [{"criterion": "no_faq", "delta": -8}]}\n```');
  assert.deepEqual(r, { geo: 72, notes: [{ criterion: 'no_faq', delta: -8 }] });
});

test('parseLlmGeoJson rechaza basura', () => {
  assert.equal(parseLlmGeoJson('nope'), null);
  assert.equal(parseLlmGeoJson('{"geo":"bad"}'), null);
});
