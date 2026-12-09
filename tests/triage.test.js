import { describe, it, expect } from 'vitest';
import { orderQueue, nextStep, effectiveLevel } from '../src/lib/triage.js';
import { zScore, lmsAt, ageInMonths } from '../src/lib/growth.js';

describe('queue', () => {
  const t = (id, level, at, dangerSigns) => ({ id, arrivedAt: at, triage: { level, dangerSigns } });
  it('orders by triage level then arrival', () => {
    const q = orderQueue([t('a', 'routine', 1), t('b', 'priority', 3), t('c', 'routine', 0), t('d', 'routine', 5, ['convulsions'])]);
    expect(q.map((x) => x.id)).toEqual(['d', 'b', 'c', 'a']);
  });
  it('sends danger signs past the waiting column', () => {
    expect(effectiveLevel(t('x', 'routine', 0, ['lethargic']))).toBe('emergency');
    expect(nextStep('triage', t('x', 'routine', 0, ['lethargic']))).toBe('consult');
    expect(nextStep('triage', t('y', 'routine', 0))).toBe('waiting');
  });
});

describe('growth', () => {
  it('gives z = 0 at the median (WHO 2006, boys, 12 months)', () => {
    const lms = lmsAt('wfa', 'male', 365);
    expect(zScore(lms[1], lms)).toBeCloseTo(0, 6);
  });
  it('interpolates between ages', () => {
    const [, M] = lmsAt('wfa', 'female', 304);
    expect(M).toBeGreaterThan(8.2);
    expect(M).toBeLessThan(8.9);
  });
  it('counts whole months of age', () => {
    expect(ageInMonths('2025-01-15', '2026-01-14')).toBe(11);
    expect(ageInMonths('2025-01-15', '2026-01-15')).toBe(12);
  });
});
