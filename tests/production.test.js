import { describe, it, expect } from 'vitest';
import { stateToDocs, docsToState, staffToUser, SLICES } from '../src/lib/production.js';

describe('production bridge shape', () => {
  it('keeps only the clinic slices, never device-local settings', () => {
    const docs = stateToDocs({ patients: [{ id: 'p1' }], theme: 'dark', lang: 'ar', userId: 'u1', locationId: 'x', visitFee: 50 });
    expect(Object.keys(docs).sort()).toEqual(['patients', 'visitFee']);
  });
  it('round-trips', () => {
    const state = { patients: [{ id: 'p1', name: 'Layla' }], orders: [], facilityName: 'Al Amal', charges: [{ id: 'c1', amount: 50 }] };
    expect(docsToState(stateToDocs(state))).toEqual(state);
  });
  it('every slice survives the trip', () => {
    const state = Object.fromEntries(SLICES.map((k) => [k, Array.isArray([]) ? [] : []]));
    expect(Object.keys(stateToDocs(state)).sort()).toEqual([...SLICES].sort());
  });
  it('maps a staff document to an access user', () => {
    expect(staffToUser('u9', { name: 'Dr A', roles: ['clinician'], facilities: ['f1'] })).toEqual({ uid: 'u9', name: 'Dr A', roles: ['clinician'], facilities: ['f1'] });
    expect(staffToUser('u9', null)).toBeNull();
    expect(staffToUser('u9', {}, 'a@b.c').name).toBe('a@b.c');
  });
});
