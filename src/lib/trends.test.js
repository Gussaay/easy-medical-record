import { describe, it, expect } from 'vitest';
import { resultSeries, chartPoints } from './trends.js';

describe('trend graphs', () => {
  it('builds a series from numeric results', () => {
    const state = { results: [
      { patientId: 'p1', name: 'Hb', value: '10.5', at: 1000 },
      { patientId: 'p1', name: 'Hb', value: '11.8 g/dL', at: 2000 },
      { patientId: 'p1', name: 'CRP', value: 'positive', at: 2000 },
    ] };
    const series = resultSeries(state, 'p1');
    expect(series).toHaveLength(1);
    expect(series[0].points.map((p) => p.value)).toEqual([10.5, 11.8]);
    const pts = chartPoints(series[0].points);
    expect(pts[1].y).toBeLessThan(pts[0].y);
  });
});
