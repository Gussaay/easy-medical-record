import { describe, it, expect } from 'vitest';
import { doseIssues, validateDrugOrder } from '../src/lib/orders.js';

describe('dose guardrails', () => {
  it('passes a usual paracetamol dose', () => {
    // 10 kg child, 150 mg twice... four times a day = 60 mg/kg/day, at the cap.
    expect(doseIssues({ drugId: 'pcm-syr', dose: 150, frequency: 'qds' }, 10)).toEqual([]);
    expect(doseIssues({ drugId: 'pcm-syr', dose: 120, frequency: 'tds' }, 10)).toEqual([]);
  });
  it('blocks a paracetamol overdose per dose and per day', () => {
    const issues = doseIssues({ drugId: 'pcm-syr', dose: 300, frequency: 'qds' }, 10);
    expect(issues.some((x) => x.includes('per dose'))).toBe(true);
    expect(issues.some((x) => x.includes('mg/kg/day'))).toBe(true);
  });
  it('blocks ceftriaxone above the single-dose maximum', () => {
    expect(doseIssues({ drugId: 'ceftri', dose: 2500, frequency: 'od' }, 30).some((x) => x.includes('single-dose maximum'))).toBe(true);
  });
  it('WHO pneumonia amoxicillin (40 mg/kg twice daily) passes', () => {
    expect(doseIssues({ drugId: 'amox-susp', dose: 400, frequency: 'bd' }, 10)).toEqual([]);
  });
  it('validateDrugOrder folds the guardrails in when a weight is given', () => {
    expect(validateDrugOrder({ drugId: 'pcm-syr', dose: 300, frequency: 'qds', durationDays: 3 }, 10).some((x) => x.includes('above'))).toBe(true);
    expect(validateDrugOrder({ drugId: 'pcm-syr', dose: 300, frequency: 'qds', durationDays: 3 })).toEqual([]);
  });
  it('ignores non-milligram orders', () => {
    expect(doseIssues({ drugId: 'ors', dose: 99, frequency: 'bd' }, 10)).toEqual([]);
  });
});
