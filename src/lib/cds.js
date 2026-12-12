// cds.js: checks run on the visit before it is signed.
//
// Each check returns { id, level, text }. 'critical' needs the clinician to
// tick that they checked it; 'warning' and 'info' are shown only.
// Inspired by OpenEMR's clinical reminders. The rules here are examples to be
// agreed with the clinical lead, not clinical guidance.

import { immunizationStatus } from './immunization.js';
import { notifiableHits } from './templateEngine.js';
import { findInteractions } from './interactions.js';

// Drug names that belong to an allergy class. Plan text is matched against them.
export const ALLERGY_CLASSES = {
  penicillin: ['penicillin', 'amoxicillin', 'amoxycillin', 'ampicillin', 'amoxiclav', 'co-amoxiclav', 'augmentin', 'cloxacillin', 'flucloxacillin', 'benzathine'],
  sulfa: ['sulfa', 'sulpha', 'cotrimoxazole', 'co-trimoxazole', 'septrin', 'sulfamethoxazole'],
  nsaid: ['ibuprofen', 'diclofenac', 'aspirin', 'naproxen'],
};

const SEVERE = ['very_severe_disease', 'severe_pneumonia', 'severe_dehydration', 'sam'];

export function runChecks({ template, values, patient, encounters = [], now = Date.now() }) {
  const out = [];
  const plan = `${values.plan || ''} ${values.diagnosis || ''}`.toLowerCase();
  for (const allergy of patient.allergies || []) {
    const key = allergy.toLowerCase();
    const drugs = ALLERGY_CLASSES[key] || [key];
    const hit = drugs.find((d) => plan.includes(d));
    if (hit) out.push({ id: `allergy-${key}`, level: 'critical', text: `The plan mentions ${hit}, and this child is allergic to ${allergy}. Change the drug or confirm it is safe.` });
  }
  const cls = values.classification || [];
  if (cls.some((c) => SEVERE.includes(c)) && !values.follow_up_days && !/refer/.test(plan)) {
    out.push({ id: 'severe-no-plan', level: 'warning', text: 'A severe classification has no referral in the plan and no follow-up date.' });
  }
  const overdue = immunizationStatus(patient, encounters, now).filter((s) => s.status === 'overdue' && !(values.vaccines_today || []).includes(s.vaccine));
  if (overdue.length) out.push({ id: 'immunization', level: 'info', text: `Overdue vaccines: ${overdue.map((s) => s.label).join(', ')}. Give today if there is no reason not to.` });
  for (const ix of findInteractions(plan)) {
    out.push({ id: `interaction-${ix.pair.join('-')}`, level: ix.severity === 'critical' ? 'critical' : 'warning', text: `Drug interaction (${ix.severity}): ${ix.pair.join(' + ')}. ${ix.text}` });
  }
  for (const n of notifiableHits(template, values)) out.push({ id: `notify-${n.option}`, level: 'warning', text: `${n.label.en} is a notifiable disease. Signing alerts the surveillance focal person.` });
  return out;
}

/** The allergy a drug clashes with, or null. Used by the order basket. */
export function drugAllergyConflict(patient, drugName) {
  const name = (drugName || '').toLowerCase();
  for (const allergy of patient.allergies || []) {
    const key = allergy.toLowerCase();
    const drugs = ALLERGY_CLASSES[key] || [key];
    if (drugs.some((d) => name.includes(d))) return allergy;
  }
  return null;
}

/** Same drug ordered twice while the first is still active. */
export function duplicateOrder(orders, patientId, drugId) {
  return orders.find((o) => o.patientId === patientId && o.kind === 'drug' && o.drugId === drugId && o.status === 'active') || null;
}
