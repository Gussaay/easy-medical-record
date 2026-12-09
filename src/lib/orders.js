// orders.js: drug and lab order helpers, the logic behind the order basket,
// the lab worklist and the dispensing queue. Pure functions, tested.

import { DRUGS, FREQUENCIES, LAB_TESTS } from '../demo/catalog.js';

export const drugById = (id) => DRUGS.find((d) => d.id === id);
export const testById = (id) => LAB_TESTS.find((t) => t.id === id);
export const freqById = (id) => FREQUENCIES.find((f) => f.id === id);

/** A weight-based dose suggestion, rounded to a sensible step. null when the drug has none. */
export function suggestDose(drug, weightKg) {
  if (!drug?.mgPerKg || !weightKg) return null;
  const mg = drug.mgPerKg * weightKg;
  const step = mg < 50 ? 2.5 : mg < 500 ? 5 : 25;
  return Math.round(mg / step) * step;
}

/** How many doses a course needs: frequency per day times days. A stat dose is one. */
export function dosesInCourse(frequencyId, days) {
  const f = freqById(frequencyId);
  if (!f) return 0;
  if (f.once) return 1;
  return f.perDay * Math.max(0, Number(days) || 0);
}

/** One line a pharmacist or nurse can read: "Amoxicillin 360 mg oral, twice daily for 5 days". */
export function orderLine(o) {
  if (o.kind === 'lab') return `${testById(o.testId)?.name || o.testId}${o.urgency === 'stat' ? ' (urgent)' : ''}`;
  const d = drugById(o.drugId);
  const f = freqById(o.frequency);
  const days = f?.once ? '' : o.durationDays ? ` for ${o.durationDays} days` : '';
  return `${d?.name || o.drugId} ${o.dose ?? ''} ${o.unit || d?.unit || ''} ${o.route || d?.route || ''}, ${(f?.name || o.frequency || '').toLowerCase()}${days}`.replace(/\s+/g, ' ').trim();
}

/** Whether an order is still running on a given day. */
export function isActive(o, now = Date.now()) {
  if (o.status !== 'active') return false;
  if (o.kind !== 'drug' || !o.durationDays) return true;
  return now < o.at + o.durationDays * 864e5;
}

/**
 * Dose-range guardrails: the order's dose against the formulary's usual
 * maxima for this drug (catalog maxDosePerKg / maxDayPerKg / maxDoseMg),
 * using the child's weight. Only milligram orders can be checked this way.
 */
export function doseIssues(o, weightKg) {
  const d = drugById(o?.drugId);
  const dose = Number(o?.dose);
  if (!d || !(dose > 0) || d.unit !== 'mg') return [];
  const out = [];
  if (d.maxDoseMg && dose > d.maxDoseMg) out.push(`${d.name} ${dose} mg is above the single-dose maximum of ${d.maxDoseMg} mg.`);
  if (weightKg > 0) {
    const perKg = dose / weightKg;
    if (d.maxDosePerKg && perKg > d.maxDosePerKg) out.push(`${d.name} at ${perKg.toFixed(1)} mg/kg is above the usual maximum of ${d.maxDosePerKg} mg/kg per dose.`);
    const f = freqById(o.frequency);
    if (d.maxDayPerKg && f?.perDay) {
      const day = perKg * f.perDay;
      if (day > d.maxDayPerKg) out.push(`${d.name} at ${day.toFixed(0)} mg/kg/day is above the usual maximum of ${d.maxDayPerKg} mg/kg/day.`);
    }
  }
  return out;
}

/** Problems with a drug order before it can be signed. */
export function validateDrugOrder(o, weightKg) {
  const out = [];
  if (!o.drugId || !drugById(o.drugId)) out.push('Pick a drug');
  if (!(Number(o.dose) > 0)) out.push('Enter a dose');
  if (!freqById(o.frequency)) out.push('Pick how often');
  if (!freqById(o.frequency)?.once && o.frequency !== 'prn' && !(Number(o.durationDays) > 0)) out.push('Enter how many days');
  return [...out, ...doseIssues(o, weightKg)];
}

/**
 * Flag a single result against its analyte: 'critical', 'high', 'low',
 * 'abnormal' (for coded answers) or null when normal or unknown.
 */
export function resultFlag(analyte, value) {
  if (value === '' || value == null) return null;
  if (analyte.answers) return analyte.abnormal?.includes(value) ? 'abnormal' : null;
  const n = Number(value);
  if (Number.isNaN(n)) return null;
  if (analyte.critical && (n < analyte.critical[0] || n > analyte.critical[1])) return 'critical';
  if (analyte.range) {
    if (n < analyte.range[0]) return 'low';
    if (n > analyte.range[1]) return 'high';
  }
  return null;
}

/** All the flags of a result, with their analyte. */
export function resultFlags(test, values) {
  return (test?.analytes || []).map((a) => ({ analyte: a, value: values?.[a.id], flag: resultFlag(a, values?.[a.id]) })).filter((x) => x.flag);
}

/** Where a lab order stands for the lab worklist. */
export const LAB_STEPS = ['new', 'in_progress', 'completed', 'rejected'];

/** Stock that will be short after dispensing, or under its reorder level. */
export function stockStatus(item, now = Date.now()) {
  const soonest = (item.batches || []).filter((b) => b.qty > 0).map((b) => new Date(b.expiry).getTime()).sort((a, b) => a - b)[0];
  const onHand = (item.batches || []).reduce((s, b) => s + b.qty, 0);
  return {
    onHand,
    low: onHand <= item.reorder,
    out: onHand === 0,
    expiringSoon: soonest ? soonest - now < 90 * 864e5 : false,
    expired: soonest ? soonest < now : false,
    soonest: soonest ? new Date(soonest).toISOString().slice(0, 10) : null,
  };
}

/** Take qty from batches, first to expire first out. Returns new batches or null if not enough. */
export function takeFromBatches(batches, qty) {
  const total = batches.reduce((s, b) => s + b.qty, 0);
  if (qty > total) return null;
  let left = qty;
  return [...batches].sort((a, b) => (a.expiry < b.expiry ? -1 : 1)).map((b) => {
    const take = Math.min(b.qty, left);
    left -= take;
    return { ...b, qty: b.qty - take };
  });
}
