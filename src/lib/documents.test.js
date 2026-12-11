import { describe, it, expect } from 'vitest';
import { schoolExcuse, screeningsDue } from './documents.js';

describe('documents', () => {
  it('excuse spans the requested days', () => {
    const text = schoolExcuse({ name: 'A', mrn: '1' }, { days: 3, from: new Date('2026-12-11') });
    expect(text).toContain('2026-12-13');
  });
  it('screenings become due with age', () => {
    const dob = new Date(Date.now() - 20 * 30.44 * 86400000).toISOString().slice(0, 10);
    const due = screeningsDue({ dob }).filter((s) => s.status === 'due').map((s) => s.id);
    expect(due).toContain('anemia');
    expect(due).toContain('mchat18');
  });
});
