import { describe, it, expect } from 'vitest';
import { findInteractions } from './interactions.js';

describe('findInteractions', () => {
  it('flags two NSAIDs', () => {
    expect(findInteractions('ibuprofen syrup + diclofenac supp').length).toBeGreaterThan(0);
  });
  it('does not flag a single NSAID', () => {
    expect(findInteractions('ibuprofen 100mg/5ml')).toEqual([]);
  });
  it('flags critical pair', () => {
    const r = findInteractions('metronidazole and warfarin');
    expect(r[0].severity).toBe('critical');
  });
  it('empty plan is clean', () => {
    expect(findInteractions('')).toEqual([]);
  });
});
