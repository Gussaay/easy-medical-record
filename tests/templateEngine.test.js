import { describe, it, expect } from 'vitest';
import ped from '../src/templates/pediatrics.v1.json';
import { validateTemplate, isVisible, rangeStatus, missingRequired, raisedFlags, indicatorHits, computeAll, allFields } from '../src/lib/templateEngine.js';
import { weightForAgeZ } from '../src/lib/growth.js';

const field = (id) => allFields(ped).find((f) => f.id === id);
const fns = { wfaZ: (v, c) => weightForAgeZ(Number(v.weight), c.sex, c.ageMonths) };

describe('pediatric template', () => {
  it('is valid', () => {
    expect(validateTemplate(ped)).toEqual([]);
  });
  it('catches a broken template', () => {
    const bad = { ...ped, flags: [{ id: 'x', level: 'emergency', when: { field: 'nope', op: 'eq' } }] };
    expect(validateTemplate(bad).join()).toMatch(/unknown field nope/);
  });
  it('shows MUAC only from 6 to 59 months', () => {
    expect(isVisible(field('muac'), {}, { ageMonths: 3 })).toBe(false);
    expect(isVisible(field('muac'), {}, { ageMonths: 18 })).toBe(true);
  });
  it('shows follow-up questions only when the symptom is ticked', () => {
    expect(isVisible(field('cough_days'), { symptoms: [] }, {})).toBe(false);
    expect(isVisible(field('cough_days'), { symptoms: ['cough'] }, {})).toBe(true);
  });
  it('judges breathing rate by age band', () => {
    expect(rangeStatus(field('resp_rate'), 52, { ageMonths: 6 })).toBe('high');
    expect(rangeStatus(field('resp_rate'), 52, { ageMonths: 1 })).toBe(null);
  });
  it('lists required fields still empty', () => {
    expect(missingRequired(ped, { temp: 37 }, { ageMonths: 12 })).toContain('plan');
    expect(missingRequired(ped, { temp: 37 }, { ageMonths: 12 })).not.toContain('temp');
  });
  it('raises danger-sign flags first', () => {
    const flags = raisedFlags(ped, { temp: 39, danger_signs: ['convulsions'] }, { ageMonths: 20 });
    expect(flags.map((f) => f.id)).toEqual(['danger_sign', 'high_fever']);
  });
  it('flags severe underweight from the computed z-score', () => {
    const ctx = { ageMonths: 12, sex: 'male' };
    const computed = computeAll(ped, { weight: 6.5 }, ctx, fns);
    expect(computed.wfa_z).toBeLessThan(-3);
    expect(raisedFlags(ped, { weight: 6.5, ...computed }, ctx).map((f) => f.id)).toContain('severe_underweight');
  });
  it('counts indicators', () => {
    expect(indicatorHits(ped, { classification: ['pneumonia'] }, { ageMonths: 30 })).toEqual(['pneumonia', 'under_5']);
  });
});
