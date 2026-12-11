import { describe, it, expect } from 'vitest';
import { milestonesForAge, growthFaltering, vaccineCertificate } from './wellChild.js';

describe('well child', () => {
  it('milestones follow age', () => {
    const dob = new Date(Date.now() - 13 * 30.44 * 86400000).toISOString().slice(0, 10);
    const { due } = milestonesForAge(dob);
    expect(due.some((b) => b.byMonths === 12)).toBe(true);
  });
  it('flags a falling weight z-score', () => {
    const p = { sex: 'male', dob: '2025-01-01', growth: [
      { date: '2025-07-01', weight: 8.0 }, { date: '2025-10-01', weight: 6.8 }] };
    expect(growthFaltering(p)).not.toBeNull();
  });
  it('certificate marks given doses', () => {
    const cert = vaccineCertificate({ name: 'A', dob: '2025-01-01', mrn: '1', vaccines: { bcg: 1 } });
    expect(cert.rows.find((r) => r.vaccine === 'BCG').given).toBe(true);
  });
});
