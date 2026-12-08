// wards.js: bed occupancy for the ward screen.

export function bedMap(ward, admissions) {
  const m = Object.fromEntries(ward.beds.map((b) => [b, null]));
  for (const a of admissions) if (a.status === 'admitted' && a.wardId === ward.id && a.bed in m) m[a.bed] = a;
  return m;
}

export function occupancy(ward, admissions) {
  const used = Object.values(bedMap(ward, admissions)).filter(Boolean).length;
  return { used, free: ward.beds.length - used, total: ward.beds.length, pct: Math.round((used / ward.beds.length) * 100) };
}

export const daysIn = (a, now = Date.now()) => Math.max(1, Math.ceil((now - a.admittedAt) / 864e5));
