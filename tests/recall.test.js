import { describe, it, expect } from 'vitest';
import { recallRows, waLink } from '../src/screens/PatientLists.jsx';

const NOW = new Date('2026-06-01T09:00:00Z').getTime();
const base = { patients: [], encounters: [], appointments: [] };

describe('recallRows', () => {
  it('lists overdue vaccines and a passed follow-up, skips merged records', () => {
    const state = {
      ...base,
      patients: [
        { id: 'p1', name: 'Layla Omar', dob: '2025-06-01', phone: '+249 912 345 678', vaccines: {} },
        { id: 'p2', name: 'Merged Child', dob: '2025-06-01', mergedInto: 'p1', vaccines: {} },
      ],
      encounters: [{ id: 'e1', patientId: 'p1', date: '2026-01-01', values: { follow_up_days: 7 } }],
    };
    const rows = recallRows(state, NOW);
    const kinds = rows.map((r) => r.kind);
    expect(kinds).toContain('Vaccines due');
    expect(kinds).toContain('Follow-up due');
    expect(rows.every((r) => r.p.id === 'p1')).toBe(true);
  });
  it('includes an appointment inside the next day only', () => {
    const state = {
      ...base,
      patients: [{ id: 'p1', name: 'Omar Ali', dob: '2026-05-20', vaccines: {} }],
      appointments: [
        { id: 'a1', patientId: 'p1', at: NOW + 5 * 36e5, reason: 'Review', status: 'booked' },
        { id: 'a2', patientId: 'p1', at: NOW + 3 * 864e5, reason: 'Later', status: 'booked' },
      ],
    };
    const rows = recallRows(state, NOW).filter((r) => r.kind.startsWith('Appointment'));
    expect(rows.length).toBe(1);
    expect(rows[0].detail).toContain('Review');
  });
});

describe('waLink', () => {
  it('builds a wa.me link with digits only and an encoded message', () => {
    const link = waLink('+249 912-345', 'Hello there');
    expect(link).toBe('https://wa.me/249912345?text=Hello%20there');
  });
  it('returns null without a phone', () => {
    expect(waLink('', 'x')).toBeNull();
    expect(waLink(undefined, 'x')).toBeNull();
  });
});
