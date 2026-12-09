import { describe, it, expect } from 'vitest';
import { zScore, valueAtZ, lmsAt, zOf, weightForAgeZAt, weightForLengthHeightZ, muacBand, acuteMalnutrition, bmi } from '../src/lib/growth.js';

// Checked against the WHO Child Growth Standards expanded tables
// (cdn.who.int): the printed SD columns of the official files.
describe('WHO 2006 official tables', () => {
  it('weight-for-age boys at birth matches the published SD points', () => {
    const lms = lmsAt('wfa', 'male', 0);
    expect(valueAtZ(0, lms)).toBeCloseTo(3.346, 2);
    expect(valueAtZ(-2, lms)).toBeCloseTo(2.459, 2);
    expect(valueAtZ(-3, lms)).toBeCloseTo(2.080, 2);
    expect(zScore(2.459, lms)).toBeCloseTo(-2, 1);
  });
  it('weight-for-age girls at birth', () => {
    const lms = lmsAt('wfa', 'female', 0);
    expect(valueAtZ(0, lms)).toBeCloseTo(3.232, 2);
    expect(valueAtZ(-2, lms)).toBeCloseTo(2.395, 2);
  });
  it('length-for-age boys at birth and at 30 months', () => {
    expect(valueAtZ(0, lmsAt('lhfa', 'male', 0))).toBeCloseTo(49.884, 1);
    expect(valueAtZ(-2, lmsAt('lhfa', 'male', 0))).toBeCloseTo(46.098, 1);
    expect(valueAtZ(0, lmsAt('lhfa', 'male', 928))).toBeCloseTo(92.292, 1);
  });
  it('head circumference boys at birth', () => {
    expect(valueAtZ(0, lmsAt('hcfa', 'male', 0))).toBeCloseTo(34.462, 1);
    expect(valueAtZ(-2, lmsAt('hcfa', 'male', 0))).toBeCloseTo(31.921, 1);
  });
  it('weight-for-length boys at 77.5 cm', () => {
    const lms = lmsAt('wfl', 'male', 77.5);
    expect(valueAtZ(0, lms)).toBeCloseTo(9.990, 1);
    expect(valueAtZ(-3, lms)).toBeCloseTo(7.865, 1);
  });
  it('weight-for-height girls at 92.5 cm', () => {
    const lms = lmsAt('wfh', 'female', 92.5);
    expect(valueAtZ(0, lms)).toBeCloseTo(13.265, 1);
    expect(valueAtZ(-2, lms)).toBeCloseTo(11.159, 1);
  });
  it('z-scores round-trip across indicators', () => {
    for (const [ind, sex, x] of [['wfa', 'female', 500], ['bfa', 'male', 1000], ['hcfa', 'female', 60]]) {
      const lms = lmsAt(ind, sex, x);
      expect(zScore(valueAtZ(-1.5, lms), lms)).toBeCloseTo(-1.5, 6);
    }
  });
  it('returns null outside the table ranges', () => {
    expect(zOf('wfa', 20, 'male', 2000)).toBeNull();
    expect(lmsAt('wfl', 'male', 130)).toBeNull();
  });
  it('weight-for-age from a date of birth', () => {
    // A boy weighing exactly the median on his first birthday scores 0.
    const median = valueAtZ(0, lmsAt('wfa', 'male', 365));
    expect(weightForAgeZAt(median, 'male', '2025-01-01', new Date('2026-01-01'))).toBeCloseTo(0, 1);
  });
  it('weight-for-length/height picks the table by age', () => {
    expect(weightForLengthHeightZ(9.99, 'male', 77.5, 18)).toBeCloseTo(0, 1);
    expect(weightForLengthHeightZ(13.47, 'male', 92.5, 30)).toBeCloseTo(0, 1);
  });
});

describe('MUAC and acute malnutrition', () => {
  it('uses the WHO fixed cut-offs for 6–59 months', () => {
    expect(muacBand(11.2, 24)).toBe('severe acute malnutrition');
    expect(muacBand(12.0, 24)).toBe('moderate acute malnutrition');
    expect(muacBand(13.0, 24)).toBe('normal');
    expect(muacBand(11.2, 3)).toBeNull();
    expect(muacBand(11.2, 72)).toBeNull();
  });
  it('SAM by any route: z, MUAC or oedema', () => {
    expect(acuteMalnutrition({ wflz: -3.4, ageMonths: 20 })).toBe('SAM');
    expect(acuteMalnutrition({ muacCm: 11.0, ageMonths: 20 })).toBe('SAM');
    expect(acuteMalnutrition({ edema: true, ageMonths: 20 })).toBe('SAM');
    expect(acuteMalnutrition({ wflz: -2.4, ageMonths: 20 })).toBe('MAM');
    expect(acuteMalnutrition({ wflz: -1.0, muacCm: 13.5, ageMonths: 20 })).toBeNull();
  });
  it('BMI from weight and height', () => {
    expect(bmi(10, 100)).toBeCloseTo(10, 6);
    expect(bmi(0, 100)).toBeNull();
  });
});
