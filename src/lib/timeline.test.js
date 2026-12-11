import { describe, it, expect } from 'vitest';
import { patientTimeline } from './timeline.js';

describe('patient timeline', () => {
  it('merges events newest first for one patient only', () => {
    const state = {
      encounters: [{ patientId: 'p1', at: 1000, type: 'OPD' }, { patientId: 'p2', at: 3000 }],
      notes: [{ patientId: 'p1', at: 2000, type: 'prescription', text: 'x' }],
    };
    const events = patientTimeline(state, 'p1');
    expect(events.map((e) => e.at)).toEqual([2000, 1000]);
  });
});
