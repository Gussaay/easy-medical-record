// Trend series for graphs: numeric lab results and growth measures
// over time, ready for a simple SVG line chart.
export function resultSeries(state, patientId) {
  const byName = {};
  for (const r of state.results || []) {
    if (r.patientId !== patientId) continue;
    const value = Number(String(r.value ?? '').replace(/[^0-9.\-]/g, ''));
    const at = new Date(r.at || r.date).getTime();
    if (!Number.isFinite(value) || !Number.isFinite(at)) continue;
    (byName[r.name || 'Result'] ||= []).push({ at, value });
  }
  return Object.entries(byName)
    .map(([name, points]) => ({ name, points: points.sort((a, b) => a.at - b.at) }))
    .filter((s) => s.points.length >= 2);
}

export function growthSeries(patient) {
  const points = [...(patient.growth || [])]
    .filter((g) => g.weight)
    .map((g) => ({ at: new Date(g.date).getTime(), value: Number(g.weight) }))
    .filter((p) => Number.isFinite(p.at) && Number.isFinite(p.value))
    .sort((a, b) => a.at - b.at);
  return points.length >= 2 ? [{ name: 'Weight (kg)', points }] : [];
}

export function chartPoints(points, width = 320, height = 110, pad = 14) {
  const xs = points.map((p) => p.at);
  const ys = points.map((p) => p.value);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  return points.map((p) => ({
    x: pad + ((p.at - minX) / spanX) * (width - pad * 2),
    y: height - pad - ((p.value - minY) / spanY) * (height - pad * 2),
    value: p.value,
    at: p.at,
  }));
}
