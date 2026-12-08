// cohort.js: the cohort builder. A cohort is the patients who meet every
// criterion. Pure, so the same function can run on a Cloud Function later.

import { ageInMonths } from './growth.js';
import { resultFlags, testById } from './orders.js';

export const CRITERIA = [
  { id: 'ageMin', label: 'Age from (months)', type: 'number' },
  { id: 'ageMax', label: 'Age up to (months)', type: 'number' },
  { id: 'sex', label: 'Sex', type: 'choice', options: [['female', 'Girl'], ['male', 'Boy']] },
  { id: 'condition', label: 'Has active condition', type: 'condition' },
  { id: 'program', label: 'Enrolled in programme', type: 'program' },
  { id: 'visitFrom', label: 'Visited on or after', type: 'date' },
  { id: 'abnormalLab', label: 'Abnormal lab result', type: 'boolean' },
  { id: 'onDrug', label: 'Has active order for', type: 'drug' },
  { id: 'admitted', label: 'Admitted now', type: 'boolean' },
];

export function runCohort(state, c = {}, now = Date.now()) {
  return state.patients.filter((p) => {
    if (p.mergedInto) return false;
    const age = ageInMonths(p.dob, new Date(now).toISOString().slice(0, 10));
    if (c.ageMin !== undefined && c.ageMin !== '' && age < Number(c.ageMin)) return false;
    if (c.ageMax !== undefined && c.ageMax !== '' && age > Number(c.ageMax)) return false;
    if (c.sex && p.sex !== c.sex) return false;
    if (c.condition && !(state.conditions || []).some((x) => x.patientId === p.id && x.status === 'active' && x.code === c.condition)) return false;
    if (c.program && !(state.enrollments || []).some((x) => x.patientId === p.id && x.programId === c.program && !x.completed)) return false;
    if (c.visitFrom && !(state.encounters || []).some((e) => e.patientId === p.id && e.date >= c.visitFrom)) return false;
    if (c.abnormalLab && !(state.results || []).some((r) => r.patientId === p.id && resultFlags(testById(r.testId), r.values).length)) return false;
    if (c.onDrug && !(state.orders || []).some((o) => o.patientId === p.id && o.kind === 'drug' && o.status === 'active' && o.drugId === c.onDrug)) return false;
    if (c.admitted && !(state.admissions || []).some((a) => a.patientId === p.id && a.status === 'admitted')) return false;
    return true;
  });
}

/** CSV with a header row; fields are quoted so commas in names are safe. */
export function toCsv(rows, cols) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.map((c) => q(c.label)).join(','), ...rows.map((r) => cols.map((c) => q(c.get(r))).join(','))].join('\n');
}
