// templateEngine.js
//
// A specialty record is data, not code. A template lists sections and fields,
// conditions that show a field, normal ranges, computed values, flags that
// raise an alert, the fields on the summary strip and the indicators that
// feed dashboards. Published versions are frozen; an encounter keeps the
// version it was written with, so it always opens the way it was recorded.

export const FIELD_TYPES = ['text', 'longtext', 'number', 'choice', 'multi', 'date', 'boolean', 'computed'];
const OPS = {
  eq: (a, b) => a === b,
  ne: (a, b) => a !== b,
  gt: (a, b) => Number(a) > b,
  gte: (a, b) => Number(a) >= b,
  lt: (a, b) => Number(a) < b,
  lte: (a, b) => Number(a) <= b,
  includes: (a, b) => Array.isArray(a) && a.includes(b),
  any: (a) => Array.isArray(a) ? a.length > 0 : a === true,
};

/** Every field of the template, flat, with its section id. */
export function allFields(t) {
  return t.sections.flatMap((s) => s.fields.map((f) => ({ ...f, section: s.id })));
}

/** Structural checks run before a template version can be published. */
export function validateTemplate(t) {
  const errors = [];
  if (!t?.id || !t?.specialty || !Number.isInteger(t?.version)) errors.push('id, specialty and an integer version are required');
  if (!Array.isArray(t?.sections) || !t.sections.length) return [...errors, 'at least one section is required'];
  const ids = new Set();
  for (const f of allFields(t)) {
    if (ids.has(f.id)) errors.push(`duplicate field id: ${f.id}`);
    ids.add(f.id);
    if (!FIELD_TYPES.includes(f.type)) errors.push(`${f.id}: unknown type ${f.type}`);
    if ((f.type === 'choice' || f.type === 'multi') && !f.options?.length) errors.push(`${f.id}: choice fields need options`);
    if (!f.label?.en || !f.label?.ar) errors.push(`${f.id}: needs an English and an Arabic label`);
  }
  const refs = [
    ...allFields(t).filter((f) => f.showIf).map((f) => [f.id, f.showIf.field]),
    ...(t.flags || []).map((g) => [g.id, g.when.field]),
    ...(t.indicators || []).map((g) => [g.id, g.when.field]),
    ...(t.summary || []).map((id) => ['summary', id]),
  ];
  for (const [owner, ref] of refs) if (!ids.has(ref) && !['ageMonths', 'sex'].includes(ref)) errors.push(`${owner}: refers to unknown field ${ref}`);
  for (const c of [...(t.flags || []), ...(t.indicators || [])]) if (!OPS[c.when.op]) errors.push(`${c.id}: unknown operator ${c.when.op}`);
  return errors;
}

/** Values plus context (age, sex) that conditions can read. */
const scope = (values, ctx) => ({ ...values, ageMonths: ctx?.ageMonths, sex: ctx?.sex });

export function test(cond, values, ctx) {
  if (!cond) return true;
  const v = scope(values, ctx)[cond.field];
  return OPS[cond.op]?.(v, cond.value) ?? false;
}

export function isVisible(field, values, ctx) {
  if (field.ageMonths) {
    const [lo, hi] = field.ageMonths;
    const a = ctx?.ageMonths;
    if (a == null || a < lo || a > hi) return false;
  }
  return test(field.showIf, values, ctx);
}

/** 'low' | 'high' | null against the field's normal range for this age. */
export function rangeStatus(field, value, ctx) {
  if (field.type !== 'number' || value === '' || value == null) return null;
  const range = (field.normalByAge || []).find((r) => ctx?.ageMonths >= r.from && ctx?.ageMonths <= r.to)?.range || field.normal;
  if (!range) return null;
  const n = Number(value);
  if (n < range[0]) return 'low';
  if (n > range[1]) return 'high';
  return null;
}

export function normalRange(field, ctx) {
  return (field.normalByAge || []).find((r) => ctx?.ageMonths >= r.from && ctx?.ageMonths <= r.to)?.range || field.normal || null;
}

/** Visible required fields still empty. */
export function missingRequired(t, values, ctx) {
  return allFields(t).filter((f) => f.required && isVisible(f, values, ctx) && (values[f.id] === undefined || values[f.id] === '' || (Array.isArray(values[f.id]) && !values[f.id].length))).map((f) => f.id);
}

/** Flags raised by the current values, most serious first. */
export function raisedFlags(t, values, ctx) {
  const rank = { emergency: 0, priority: 1, routine: 2 };
  return (t.flags || []).filter((g) => test(g.when, values, ctx)).sort((a, b) => rank[a.level] - rank[b.level]);
}

/** Indicator ids this encounter counts towards. */
export function indicatorHits(t, values, ctx) {
  return (t.indicators || []).filter((g) => test(g.when, values, ctx)).map((g) => g.id);
}

export function label(obj, lang) { return obj?.[lang] ?? obj?.en ?? ''; }

/**
 * Computed fields (type 'computed', with a `compute` key) are worked out by
 * functions the app registers, e.g. { wfaZ: (values, ctx) => number }.
 * Flags and indicators see the computed values as well as the entered ones.
 */
export function computeAll(t, values, ctx, fns = {}) {
  const out = {};
  for (const f of allFields(t)) {
    if (f.type !== 'computed') continue;
    const v = fns[f.compute]?.(values, ctx);
    out[f.id] = v == null || Number.isNaN(v) ? null : Math.round(v * 100) / 100;
  }
  return out;
}
