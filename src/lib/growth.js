// growth.js: z-scores by the WHO LMS method on the OFFICIAL WHO 2006
// Child Growth Standards tables (src/data/who2006.js, generated from the
// expanded LMS tables published by WHO at cdn.who.int).
//
//   z = ((value / M) ** L - 1) / (L * S)      (L != 0)
//
// Indicators: wfa (weight-for-age), lhfa (length/height-for-age),
// hcfa (head circumference-for-age), bfa (BMI-for-age) — all by age in
// days, 0..1856; wfl (weight-for-length, 45–110 cm) and wfh
// (weight-for-height, 65–120 cm).

import { WHO2006 } from '../data/who2006.js';

export function zScore(value, [L, M, S]) {
  if (!(value > 0)) return null;
  return L === 0 ? Math.log(value / M) / S : ((value / M) ** L - 1) / (L * S);
}

/** The value at a given z (to draw bands). */
export function valueAtZ(z, [L, M, S]) {
  return L === 0 ? M * Math.exp(S * z) : M * (1 + L * S * z) ** (1 / L);
}

const lerp = (a, b, t) => a + (b - a) * t;

/** Interpolated [L, M, S] for an indicator at axis position x
 * (age in days for wfa/lhfa/hcfa/bfa, cm for wfl/wfh). */
export function lmsAt(indicator, sex, x) {
  const t = WHO2006[indicator];
  const rows = t?.[sex];
  if (!rows || x == null || Number.isNaN(x)) return null;
  const [start, step] = t.axis;
  const pos = (x - start) / step;
  if (pos < 0 || pos > rows.length - 1) return null;
  const i = Math.floor(pos);
  if (i >= rows.length - 1) return rows[rows.length - 1];
  const f = pos - i;
  return rows[i].map((v, k) => lerp(v, rows[i + 1][k], f));
}

/** z-score for any indicator. x is age in days, or cm for wfl/wfh. */
export function zOf(indicator, value, sex, x) {
  const lms = lmsAt(indicator, sex, x);
  return lms ? zScore(value, lms) : null;
}

export function ageInDays(dob, at = new Date()) {
  const d = new Date(dob), a = new Date(at);
  if (Number.isNaN(+d) || Number.isNaN(+a)) return 0;
  return Math.max(0, Math.round((a - d) / 864e5));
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

const MONTH_DAYS = 30.4375;

/** Weight-for-age z from an age in (possibly fractional) months. */
export function weightForAgeZ(weightKg, sex, months) {
  if (months == null) return null;
  return zOf('wfa', weightKg, sex, Math.round(months * MONTH_DAYS));
}

/** Weight-for-age z from a date of birth — the precise path. */
export function weightForAgeZAt(weightKg, sex, dob, at = new Date()) {
  return zOf('wfa', weightKg, sex, ageInDays(dob, at));
}

/** Weight-for-length (< 2 years, recumbent) or weight-for-height z. */
export function weightForLengthHeightZ(weightKg, sex, cm, ageMonths) {
  if (!(cm > 0)) return null;
  if (ageMonths != null && ageMonths >= 24) return zOf('wfh', weightKg, sex, cm);
  return zOf('wfl', weightKg, sex, cm) ?? zOf('wfh', weightKg, sex, cm);
}

export function bmi(weightKg, heightCm) {
  if (!(weightKg > 0) || !(heightCm > 0)) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** WHO classification bands for weight-for-age. */
export function wfaBand(z) {
  if (z == null || Number.isNaN(z)) return null;
  if (z < -3) return 'severely underweight';
  if (z < -2) return 'underweight';
  if (z > 2) return 'check weight-for-height';
  return 'normal';
}

/** Generic band for any z: severe / moderate / normal / high / very high. */
export function zBand(z) {
  if (z == null || Number.isNaN(z)) return null;
  if (z < -3) return 'severe';
  if (z < -2) return 'moderate';
  if (z > 3) return 'very high';
  if (z > 2) return 'high';
  return 'normal';
}

/**
 * MUAC classification for 6–59 months (WHO fixed cut-offs, cm):
 * < 11.5 severe acute malnutrition, < 12.5 moderate, otherwise normal.
 * Returns null outside 6–59 months or without a measurement.
 */
export function muacBand(muacCm, ageMonths) {
  if (!(muacCm > 0) || ageMonths == null || ageMonths < 6 || ageMonths > 59) return null;
  if (muacCm < 11.5) return 'severe acute malnutrition';
  if (muacCm < 12.5) return 'moderate acute malnutrition';
  return 'normal';
}

/**
 * Acute malnutrition by any route: weight-for-length/height z, MUAC, or
 * bilateral pitting oedema (WHO/IMNCI). Returns 'SAM', 'MAM' or null.
 */
export function acuteMalnutrition({ wflz, muacCm, ageMonths, edema } = {}) {
  const mb = muacBand(muacCm, ageMonths);
  if (edema || (wflz != null && wflz < -3) || mb === 'severe acute malnutrition') return 'SAM';
  if ((wflz != null && wflz < -2) || mb === 'moderate acute malnutrition') return 'MAM';
  return null;
}

/** Percentile (0-100) for a z-score, normal CDF approximation.
 * Parents understand "المئين 50" faster than z-scores. */
export function zToPercentile(z) {
  if (z == null || Number.isNaN(z)) return null;
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  let p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  if (z > 0) p = 1 - p;
  return Math.round(Math.min(99.9, Math.max(0.1, p * 100)) * 10) / 10;
}
