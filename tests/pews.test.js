import { describe, it, expect } from 'vitest';
import { vitalScore } from '../src/lib/pews.js';

describe('vitalScore', () => {
  it('scores a well toddler as routine', () => {
    const s = vitalScore({ hr: 110, rr: 28, spo2: 98, temp: 37.1 }, 18);
    expect(s.score).toBe(0);
    expect(s.level).toBe('routine');
  });
  it('uses age bands: a newborn heart rate is not a schoolchild’s', () => {
    expect(vitalScore({ hr: 150 }, 2).score).toBe(0);
    expect(vitalScore({ hr: 150 }, 96).score).toBeGreaterThan(0);
  });
  it('low oxygen escalates, and under 90 is urgent on its own', () => {
    expect(vitalScore({ spo2: 93 }, 30).level).toBe('routine');
    const s = vitalScore({ spo2: 88, hr: 100, rr: 24, temp: 37 }, 30);
    expect(s.critical).toBe(true);
    expect(s.level).toBe('urgent');
  });
  it('a high total is urgent', () => {
    const s = vitalScore({ hr: 175, rr: 55, spo2: 91, temp: 39.6 }, 8);
    expect(s.score).toBeGreaterThanOrEqual(4);
    expect(s.level).toBe('urgent');
  });
  it('returns null when nothing was measured', () => {
    expect(vitalScore({}, 12)).toBeNull();
    expect(vitalScore({ weight: 9 }, 12)).toBeNull();
  });
});
