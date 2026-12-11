import { describe, it, expect } from 'vitest';
import { draftPrescription } from './voiceRx.js';

describe('voice prescription drafting', () => {
  it('calculates paracetamol dose from weight', () => {
    const [d] = draftPrescription('باراسيتامول عند اللزوم', 12);
    expect(d.drug).toBe('Paracetamol');
    expect(d.suggestion).toContain('180 mg');
  });
  it('flags unrecognised lines', () => {
    const [d] = draftPrescription('something unknown', 12);
    expect(d.drug).toBeNull();
  });
});
