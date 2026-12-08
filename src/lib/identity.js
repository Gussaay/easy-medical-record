// identity.js: patient identifiers, duplicate checks and merging.
//
// From OpenMRS: identifiers carry a check digit so a mistyped number is
// caught at the desk, a patient can hold several identifier types, and two
// records of the same child can be merged without losing a visit.

/** Luhn check digit for a string of digits. */
export function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}

export const makeMrn = (n) => { const body = String(n).padStart(6, '0'); return `EMR-${body}-${luhn(body)}`; };

/** 'ok', 'bad-check' (a typing error), or 'not-mrn'. */
export function checkMrn(s) {
  const m = /^EMR-?(\d{6})-?(\d)$/i.exec((s || '').trim());
  if (!m) return 'not-mrn';
  return luhn(m[1]) === m[2] ? 'ok' : 'bad-check';
}

export const ID_TYPES = [
  { id: 'national', en: 'National ID', ar: 'الرقم الوطني' },
  { id: 'birth_cert', en: 'Birth certificate', ar: 'شهادة الميلاد' },
];

// Spaces and hyphens are dropped, so "El-Sadig", "El Sadig" and "Elsadig" match.
const normName = (s) => (s || '').toLowerCase().replace(/[^a-z\u0600-\u06ff]/g, '');
const normPhone = (s) => (s || '').replace(/\D/g, '').replace(/^249|^0/, '');

function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const tmp = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp; }
  }
  return d[b.length];
}

export function nameSimilarity(a, b) {
  const x = normName(a), y = normName(b);
  if (!x || !y) return 0;
  return 1 - lev(x, y) / Math.max(x.length, y.length);
}

/** Likely existing records for a new or edited patient, best first, with reasons. */
export function findDuplicates(candidate, patients) {
  const out = [];
  for (const p of patients) {
    if (p.id === candidate.id || p.mergedInto) continue;
    const sim = nameSimilarity(candidate.name, p.name);
    const days = candidate.dob && p.dob ? Math.abs(new Date(candidate.dob) - new Date(p.dob)) / 864e5 : Infinity;
    const phone = normPhone(candidate.phone) && normPhone(candidate.phone) === normPhone(p.phone);
    const sameId = (candidate.ids || []).some((c) => c.value && (p.ids || []).some((x) => x.type === c.type && x.value === c.value));
    const reasons = [];
    if (sameId) reasons.push('same ID number');
    if (sim >= 0.8) reasons.push('similar name');
    if (days <= 31) reasons.push(days === 0 ? 'same date of birth' : 'close date of birth');
    if (phone) reasons.push('same phone');
    const likely = sameId || (sim >= 0.8 && (days <= 31 || phone)) || (phone && sim >= 0.6 && days <= 366);
    if (likely) out.push({ patient: p, score: sim + (days <= 31 ? 0.5 : 0) + (phone ? 0.5 : 0) + (sameId ? 2 : 0), reasons });
  }
  return out.sort((a, b) => b.score - a.score);
}

/**
 * Merge `dropId` into `keepId`. Every visit, ticket, appointment and
 * telemedicine session moves to the kept record; growth points, allergies,
 * problems and identifiers are joined; the dropped record stays as an alias
 * (mergedInto) so old links and printed cards still find the child.
 */
export function mergePatients(data, keepId, dropId, by, now = Date.now()) {
  const keep = data.patients.find((p) => p.id === keepId), drop = data.patients.find((p) => p.id === dropId);
  if (!keep || !drop || keepId === dropId) throw new Error('Pick two different patients');
  if (drop.mergedInto) throw new Error('That record was already merged');
  const move = (list) => (list || []).map((x) => (x.patientId === dropId ? { ...x, patientId: keepId } : x));
  const uniq = (a) => [...new Set(a)];
  const merged = {
    ...keep,
    allergies: uniq([...(keep.allergies || []), ...(drop.allergies || [])]),
    allergyDetails: [...(keep.allergyDetails || []), ...(drop.allergyDetails || []).filter((d) => !(keep.allergyDetails || []).some((k) => k.allergen === d.allergen))],
    problems: uniq([...(keep.problems || []), ...(drop.problems || [])]),
    growth: [...(keep.growth || []), ...(drop.growth || [])].sort((a, b) => (a.date < b.date ? -1 : 1)),
    vaccines: Object.fromEntries(uniq([...Object.keys(keep.vaccines || {}), ...Object.keys(drop.vaccines || {})]).map((k) => [k, Math.max(keep.vaccines?.[k] || 0, drop.vaccines?.[k] || 0)])),
    ids: [...(keep.ids || []), ...(drop.ids || []).filter((d) => !(keep.ids || []).some((k) => k.type === d.type && k.value === d.value)), { type: 'merged_mrn', value: drop.mrn }],
  };
  return {
    patients: data.patients.map((p) => (p.id === keepId ? merged : p.id === dropId ? { ...p, mergedInto: keepId, mergedAt: now, mergedBy: by } : p)),
    encounters: move(data.encounters), tickets: move(data.tickets), appointments: move(data.appointments), telemed: move(data.telemed), obs: move(data.obs),
    ...Object.fromEntries(['visits', 'vitals', 'conditions', 'orders', 'results', 'dispenses', 'admissions', 'enrollments', 'notes', 'attachments', 'vaccineLog'].filter((k) => data[k]).map((k) => [k, move(data[k])])),
    ...(data.lists ? { lists: data.lists.map((l) => ({ ...l, patientIds: [...new Set(l.patientIds.map((x) => (x === dropId ? keepId : x)))] })) } : {}),
  };
}
