import { describe, it, expect } from 'vitest';
import { recallList, whatsappLink } from './recall.js';

const state = {
  patients: [{ id: 'p1', name: 'Malek', dob: '2024-01-01', phone: '+20 100 000 0000' }],
  encounters: [], conditions: [{ id: 'c1', patientId: 'p1', status: 'active', label: 'Asthma' }],
  foodLadders: [{ id: 'fl1', patientId: 'p1', status: 'paused' }],
  appointments: [{ id: 'a1', patientId: 'p1', at: Date.now() + 3600000 }],
};

describe('recall worklist', () => {
  it('collects follow-up, paused ladder and appointment recalls', () => {
    const kinds = recallList(state).map((r) => r.kind);
    expect(kinds).toContain('followup');
    expect(kinds).toContain('ladder');
    expect(kinds).toContain('appointment');
  });
  it('builds a WhatsApp link with digits only', () => {
    expect(whatsappLink(state.patients[0], 'hi')).toContain('wa.me/201000000000');
  });
});
