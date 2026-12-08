// immunization.js: what is due, overdue or upcoming for a child.
//
// DEMO SCHEDULE, in the shape of the WHO-recommended infant schedule.
// The clinic's national EPI schedule must replace it before use; the
// schedule is data, so that is a change to this list, not to the logic.

export const SCHEDULE = [
  { vaccine: 'bcg', dose: 1, weeks: 0 },
  { vaccine: 'opv', dose: 1, weeks: 0 }, { vaccine: 'opv', dose: 2, weeks: 6 }, { vaccine: 'opv', dose: 3, weeks: 10 }, { vaccine: 'opv', dose: 4, weeks: 14 },
  { vaccine: 'penta', dose: 1, weeks: 6 }, { vaccine: 'penta', dose: 2, weeks: 10 }, { vaccine: 'penta', dose: 3, weeks: 14 },
  { vaccine: 'pcv', dose: 1, weeks: 6 }, { vaccine: 'pcv', dose: 2, weeks: 10 }, { vaccine: 'pcv', dose: 3, weeks: 14 },
  { vaccine: 'rota', dose: 1, weeks: 6 }, { vaccine: 'rota', dose: 2, weeks: 10 },
  { vaccine: 'ipv', dose: 1, weeks: 14 },
  { vaccine: 'measles', dose: 1, weeks: 39 }, { vaccine: 'measles', dose: 2, weeks: 78 },
];

export const NAMES = { bcg: 'BCG', opv: 'OPV', penta: 'Penta', pcv: 'PCV', rota: 'Rota', ipv: 'IPV', measles: 'Measles' };
const GRACE_DAYS = 28;

/** Doses given per vaccine: the record's history plus doses ticked at visits. */
export function dosesGiven(patient, encounters = []) {
  const n = { ...(patient.vaccines || {}) };
  for (const e of encounters) if (e.patientId === patient.id) for (const v of e.values?.vaccines_today || []) n[v] = (n[v] || 0) + 1;
  return n;
}

/** The next dose of each vaccine with its date and status: overdue, due, upcoming. */
export function immunizationStatus(patient, encounters = [], now = Date.now()) {
  const given = dosesGiven(patient, encounters), born = new Date(patient.dob).getTime();
  const out = [];
  for (const v of Object.keys(NAMES)) {
    const next = SCHEDULE.find((s) => s.vaccine === v && s.dose === (given[v] || 0) + 1);
    if (!next) continue;
    const due = born + next.weeks * 7 * 864e5;
    const status = now > due + GRACE_DAYS * 864e5 ? 'overdue' : now >= due ? 'due' : 'upcoming';
    out.push({ vaccine: v, dose: next.dose, due, status, label: `${NAMES[v]} ${next.dose}` });
  }
  return out.sort((a, b) => a.due - b.due);
}
