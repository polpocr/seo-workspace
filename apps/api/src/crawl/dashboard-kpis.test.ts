import assert from 'node:assert/strict';
import { test } from 'node:test';
import { improvementsCount, overallStatus, sparklineScores, trendDelta } from './dashboard-kpis';

test('overallStatus: sin scores → Sin datos', () => {
  assert.deepEqual(overallStatus(null, null, 0), { label: 'Sin datos', tone: 'empty' });
  assert.deepEqual(overallStatus(80, null, 0), { label: 'Sin datos', tone: 'empty' });
});

test('overallStatus: críticos o min < 40 → Crítico', () => {
  assert.equal(overallStatus(90, 90, 1).label, 'Crítico');
  assert.equal(overallStatus(30, 90, 0).label, 'Crítico');
  assert.equal(overallStatus(90, 39, 0).tone, 'critical');
});

test('overallStatus: umbrales Regular / Bueno / Excelente', () => {
  assert.deepEqual(overallStatus(50, 80, 0), { label: 'Regular', tone: 'warn' });
  assert.deepEqual(overallStatus(70, 80, 0), { label: 'Bueno', tone: 'ok' });
  assert.deepEqual(overallStatus(80, 80, 0), { label: 'Excelente', tone: 'good' });
});

test('trendDelta: hace falta ≥2 scores', () => {
  assert.equal(trendDelta([]), null);
  assert.equal(trendDelta([70]), null);
  assert.equal(trendDelta([70, 75]), 5);
  assert.equal(trendDelta([80, 72]), -8);
  assert.equal(trendDelta([60, 61, 61]), 0);
});

test('sparklineScores ignora nulls', () => {
  assert.deepEqual(
    sparklineScores([{ projectScore: 10 }, { projectScore: null }, { projectScore: 12 }]),
    [10, 12],
  );
});

test('improvementsCount: claves del anterior ausentes en el actual', () => {
  assert.equal(improvementsCount([], []), 0);
  assert.equal(
    improvementsCount(
      [
        { code: 'title_missing', url: '/a' },
        { code: 'h1_missing', url: '/b' },
      ],
      [{ code: 'title_missing', url: '/a' }],
    ),
    1,
  );
  assert.equal(
    improvementsCount([{ code: 'title_missing', url: '/a' }], [{ code: 'title_missing', url: '/a' }]),
    0,
  );
});
