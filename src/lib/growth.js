// growth.js: z-scores by the WHO LMS method.
//
//   z = ((value / M) ** L - 1) / (L * S)      (L != 0)
//
// DEMO REFERENCE DATA. The weight-for-age table below holds approximate
// medians at a few ages so the prototype can draw a sparkline and a band.
// It is NOT the official WHO table and must not be used for clinical
// decisions. Phase 3 replaces it with the full WHO 2006 LMS tables
// (weight-for-age, length/height-for-age, weight-for-length/height,
// head circumference, MUAC), loaded as data and checked by tests against
// WHO's published values.

export const DEMO_WFA = {
  // month: [L, M (kg), S]
  male: { 0: [0.35, 3.3, 0.146], 1: [0.27, 4.5, 0.135], 2: [0.24, 5.6, 0.124], 3: [0.23, 6.4, 0.120], 4: [0.21, 7.0, 0.117], 5: [0.19, 7.5, 0.116], 6: [0.17, 7.9, 0.115], 9: [0.12, 8.9, 0.112], 12: [0.09, 9.6, 0.112], 18: [0.05, 10.9, 0.114], 24: [0.0, 12.2, 0.116], 36: [-0.06, 14.3, 0.122], 48: [-0.12, 16.3, 0.128], 60: [-0.17, 18.3, 0.133] },
  female: { 0: [0.38, 3.2, 0.142], 1: [0.23, 4.2, 0.137], 2: [0.20, 5.1, 0.129], 3: [0.18, 5.8, 0.124], 4: [0.15, 6.4, 0.123], 5: [0.12, 6.9, 0.122], 6: [0.10, 7.3, 0.122], 9: [0.05, 8.2, 0.121], 12: [0.01, 8.9, 0.122], 18: [-0.05, 10.2, 0.125], 24: [-0.10, 11.5, 0.128], 36: [-0.18, 13.9, 0.135], 48: [-0.24, 16.1, 0.141], 60: [-0.30, 18.2, 0.146] },
};

function lerp(a, b, t) { return a + (b - a) * t; }

/** L, M, S at an age in months, interpolated between the table's ages. */
export function lmsAt(table, sex, months) {
  const rows = table[sex];
  if (!rows) return null;
  const ages = Object.keys(rows).map(Number).sort((a, b) => a - b);
  if (months < ages[0] || months > ages.at(-1)) return null;
  let i = ages.findIndex((a) => a >= months);
  if (ages[i] === months) return rows[ages[i]];
  const a0 = ages[i - 1], a1 = ages[i], t = (months - a0) / (a1 - a0);
  return rows[a0].map((v, k) => lerp(v, rows[a1][k], t));
}

export function zScore(value, [L, M, S]) {
  if (!(value > 0)) return null;
  return L === 0 ? Math.log(value / M) / S : ((value / M) ** L - 1) / (L * S);
}

/** The value at a given z (to draw bands). */
export function valueAtZ(z, [L, M, S]) {
  return L === 0 ? M * Math.exp(S * z) : M * (1 + L * S * z) ** (1 / L);
}

export function weightForAgeZ(weightKg, sex, months, table = DEMO_WFA) {
  const lms = lmsAt(table, sex, months);
  return lms ? zScore(weightKg, lms) : null;
}

/** WHO classification bands for weight-for-age. */
export function wfaBand(z) {
  if (z == null || Number.isNaN(z)) return null;
  if (z < -3) return 'severely underweight';
  if (z < -2) return 'underweight';
  if (z > 2) return 'check weight-for-height';
  return 'normal';
}

export function ageInMonths(dob, at = new Date()) {
  const d = new Date(dob), a = new Date(at);
  let m = (a.getFullYear() - d.getFullYear()) * 12 + (a.getMonth() - d.getMonth());
  if (a.getDate() < d.getDate()) m -= 1;
  return Math.max(0, m);
}

export function ageLabel(dob, at = new Date()) {
  const m = ageInMonths(dob, at);
  if (m < 1) return `${Math.max(0, Math.round((new Date(at) - new Date(dob)) / 864e5))} d`;
  if (m < 24) return `${m} mo`;
  const y = Math.floor(m / 12), r = m % 12;
  return r ? `${y} y ${r} mo` : `${y} y`;
}
