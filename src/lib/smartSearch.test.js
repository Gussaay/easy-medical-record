import { describe, it, expect } from 'vitest';
import { smartSearch } from './smartSearch.js';

describe('smart search', () => {
  it('finds patients, diagnoses and drugs from one query', () => {
    const state = {
      patients: [{ id: 'p1', name: 'Omar Ali', mrn: 'MRN1' }],
      conditions: [{ patientId: 'p1', name: 'Asthma', status: 'active' }],
      orders: [{ patientId: 'p1', kind: 'drug', name: 'Salbutamol', status: 'active' }],
      notes: [],
    };
    expect(smartSearch(state, 'omar')[0].kind).toBe('patient');
    expect(smartSearch(state, 'asthma')[0].kind).toBe('diagnosis');
    expect(smartSearch(state, 'salbutamol')[0].patientName).toBe('Omar Ali');
    expect(smartSearch(state, 'x')).toEqual([]);
  });
});
