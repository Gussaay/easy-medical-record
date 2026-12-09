// pews.js: a paediatric early-warning score from the vitals the app already
// records. Age-banded heart and breathing rates, oxygen saturation and
// temperature each score 0–2; the total sorts children into routine /
// watch / urgent review. It is a screening aid that sits beside the
// template's own ranges and the triage danger signs — not a diagnosis.

const BANDS = [
  { maxMonths: 3, hr: [100, 160], rr: [30, 60] },
  { maxMonths: 12, hr: [90, 150], rr: [25, 50] },
  { maxMonths: 24, hr: [85, 140], rr: [20, 45] },
  { maxMonths: 72, hr: [80, 130], rr: [18, 35] },
  { maxMonths: Infinity, hr: [70, 120], rr: [14, 25] },
];

const bandFor = (ageMonths) => BANDS.find((b) => ageMonths <= b.maxMonths) || BANDS.at(-1);

function rateScore(value, [lo, hi]) {
  if (value == null || value === '' || Number.isNaN(Number(value))) return null;
  const v = Number(value);
  if (v >= lo && v <= hi) return 0;
  const limit = v < lo ? lo : hi;
  return Math.abs(v - limit) / limit <= 0.2 ? 1 : 2;
}

function spo2Score(v) {
  if (v == null || v === '' || Number.isNaN(Number(v))) return null;
  const n = Number(v);
  if (n >= 95) return 0;
  if (n >= 92) return 1;
  return 2;
}

function tempScore(v) {
  if (v == null || v === '' || Number.isNaN(Number(v))) return null;
  const n = Number(v);
  if (n >= 36.5 && n <= 37.9) return 0;
  if ((n >= 35 && n < 36.5) || (n >= 38 && n < 39)) return 1;
  return 2;
}

/**
 * Score a vitals reading ({hr, rr, spo2, temp}) for a child of ageMonths.
 * Returns { score, level, parts } or null when nothing scorable was taken.
 * level: 'routine' (0–1), 'watch' (2–3), 'urgent' (4+, or SpO2 under 90).
 */
export function vitalScore(vitals, ageMonths) {
  if (!vitals || ageMonths == null) return null;
  const band = bandFor(ageMonths);
  const parts = [
    { id: 'hr', label: 'Heart rate', score: rateScore(vitals.hr, band.hr) },
    { id: 'rr', label: 'Breathing rate', score: rateScore(vitals.rr, band.rr) },
    { id: 'spo2', label: 'SpO₂', score: spo2Score(vitals.spo2) },
    { id: 'temp', label: 'Temperature', score: tempScore(vitals.temp) },
  ].filter((p) => p.score != null);
  if (!parts.length) return null;
  const score = parts.reduce((a, p) => a + p.score, 0);
  const critical = Number(vitals.spo2) > 0 && Number(vitals.spo2) < 90;
  const level = critical || score >= 4 ? 'urgent' : score >= 2 ? 'watch' : 'routine';
  return { score, level, parts, critical };
}

export const SCORE_TEXT = {
  routine: 'Routine — keep the usual observations.',
  watch: 'Watch — repeat the vitals within the hour and tell the clinician.',
  urgent: 'Urgent — the clinician should review this child now.',
};
