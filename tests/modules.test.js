import { describe, it, expect } from 'vitest';
import { suggestDose, dosesInCourse, orderLine, isActive, validateDrugOrder, resultFlag, resultFlags, stockStatus, takeFromBatches, testById } from '../src/lib/orders.js';
import { runCohort, toCsv } from '../src/lib/cohort.js';
import { bedMap, occupancy, daysIn } from '../src/lib/wards.js';
import { drugAllergyConflict, duplicateOrder } from '../src/lib/cds.js';
import { mergePatients } from '../src/lib/identity.js';
import { can, ROLE_ACTIONS, ACTIONS } from '../src/lib/access.js';
import { WARDS } from '../src/demo/catalog.js';

describe('orders', () => {
  it('suggests a weight-based dose rounded to a usable step', () => {
    expect(suggestDose({ mgPerKg: 40 }, 9.2)).toBe(370);
    expect(suggestDose({ mgPerKg: 15 }, 3)).toBe(45);
    expect(suggestDose({}, 9)).toBeNull();
  });
  it('counts the doses in a course', () => {
    expect(dosesInCourse('bd', 5)).toBe(10);
    expect(dosesInCourse('stat', 0)).toBe(1);
    expect(dosesInCourse('prn', 5)).toBe(0);
  });
  it('writes an order as one readable line', () => {
    expect(orderLine({ kind: 'drug', drugId: 'amox-susp', dose: 360, unit: 'mg', route: 'oral', frequency: 'bd', durationDays: 5 })).toBe('Amoxicillin 360 mg oral, twice daily for 5 days');
    expect(orderLine({ kind: 'lab', testId: 'cbc', urgency: 'stat' })).toBe('Complete blood count (urgent)');
  });
  it('ends a course after its days', () => {
    const o = { kind: 'drug', status: 'active', at: 0, durationDays: 5 };
    expect(isActive(o, 4 * 864e5)).toBe(true);
    expect(isActive(o, 6 * 864e5)).toBe(false);
    expect(isActive({ ...o, status: 'discontinued' }, 0)).toBe(false);
  });
  it('refuses an incomplete drug order', () => {
    expect(validateDrugOrder({ drugId: 'amox-susp', dose: 0, frequency: 'bd', durationDays: 5 })).toContain('Enter a dose');
    expect(validateDrugOrder({ drugId: 'amox-susp', dose: 100, frequency: 'bd' })).toContain('Enter how many days');
    expect(validateDrugOrder({ drugId: 'amox-susp', dose: 100, frequency: 'stat' })).toEqual([]);
  });
  it('flags lab results against ranges and critical limits', () => {
    const glu = testById('glu').analytes[0];
    expect(resultFlag(glu, 5)).toBeNull();
    expect(resultFlag(glu, 3)).toBe('low');
    expect(resultFlag(glu, 2)).toBe('critical');
    expect(resultFlag(testById('mrdt').analytes[0], 'P. falciparum')).toBe('abnormal');
    expect(resultFlags(testById('cbc'), { hb: 7.4, wbc: 10, plt: 300 }).map((f) => f.analyte.id)).toEqual(['hb']);
  });
});

describe('stock', () => {
  const item = { reorder: 10, batches: [{ lot: 'B', qty: 8, expiry: '2030-01-01' }, { lot: 'A', qty: 5, expiry: '2029-01-01' }] };
  it('takes from the batch that expires first', () => {
    const b = takeFromBatches(item.batches, 6);
    expect(b.find((x) => x.lot === 'A').qty).toBe(0);
    expect(b.find((x) => x.lot === 'B').qty).toBe(7);
    expect(takeFromBatches(item.batches, 99)).toBeNull();
  });
  it('knows when to reorder and what expires soon', () => {
    const st = stockStatus(item, new Date('2028-11-01').getTime());
    expect(st.onHand).toBe(13);
    expect(st.low).toBe(false);
    expect(st.expiringSoon).toBe(true);
    expect(stockStatus({ reorder: 5, batches: [{ qty: 0, expiry: '2030-01-01' }] }).out).toBe(true);
  });
});

describe('order safety', () => {
  it('catches a drug from an allergy class', () => {
    expect(drugAllergyConflict({ allergies: ['Penicillin'] }, 'Amoxicillin')).toBe('Penicillin');
    expect(drugAllergyConflict({ allergies: ['Sulfa'] }, 'Cotrimoxazole')).toBe('Sulfa');
    expect(drugAllergyConflict({ allergies: ['Peanut'] }, 'Paracetamol')).toBeNull();
  });
  it('spots a duplicate active order', () => {
    const orders = [{ patientId: 'p1', kind: 'drug', drugId: 'amox-susp', status: 'active' }];
    expect(duplicateOrder(orders, 'p1', 'amox-susp')).toBeTruthy();
    expect(duplicateOrder(orders, 'p2', 'amox-susp')).toBeNull();
  });
});

describe('cohort builder', () => {
  const now = new Date('2026-12-08').getTime();
  const state = {
    patients: [{ id: 'a', sex: 'male', dob: '2025-12-01' }, { id: 'b', sex: 'female', dob: '2022-01-01' }, { id: 'c', sex: 'female', dob: '2026-06-01', mergedInto: 'b' }],
    conditions: [{ patientId: 'b', code: 'J45.9', status: 'active' }, { patientId: 'a', code: 'J45.9', status: 'inactive' }],
    enrollments: [{ patientId: 'a', programId: 'otp' }], encounters: [], results: [], orders: [], admissions: [{ patientId: 'a', status: 'admitted' }],
  };
  it('matches every criterion and skips merged records', () => {
    expect(runCohort(state, {}, now).map((p) => p.id)).toEqual(['a', 'b']);
    expect(runCohort(state, { condition: 'J45.9' }, now).map((p) => p.id)).toEqual(['b']);
    expect(runCohort(state, { ageMax: 24, program: 'otp', admitted: true }, now).map((p) => p.id)).toEqual(['a']);
    expect(runCohort(state, { sex: 'male', condition: 'J45.9' }, now)).toEqual([]);
  });
  it('quotes CSV fields', () => {
    expect(toCsv([{ n: 'Ali, "Jr"' }], [{ label: 'Name', get: (r) => r.n }])).toBe('"Name"\n"Ali, ""Jr"""');
  });
});

describe('wards', () => {
  const ward = WARDS[1];
  const ads = [{ status: 'admitted', wardId: ward.id, bed: 'N2', admittedAt: 0 }, { status: 'discharged', wardId: ward.id, bed: 'N1' }];
  it('maps beds and counts occupancy', () => {
    expect(bedMap(ward, ads).N2).toBeTruthy();
    expect(bedMap(ward, ads).N1).toBeNull();
    expect(occupancy(ward, ads)).toMatchObject({ used: 1, free: 3, total: 4, pct: 25 });
    expect(daysIn({ admittedAt: 0 }, 1.5 * 864e5)).toBe(2);
  });
});

describe('new permissions', () => {
  const u = (roles) => ({ uid: 'x', roles, facilities: ['f1'] });
  it('keeps lab and pharmacy staff to their own work', () => {
    expect(can(u(['lab_tech']), 'lab.work')).toBe(true);
    expect(can(u(['lab_tech']), 'order.write')).toBe(false);
    expect(can(u(['pharmacist']), 'pharmacy.dispense')).toBe(true);
    expect(can(u(['pharmacist']), 'note.write')).toBe(false);
    expect(can(u(['nurse']), 'order.write')).toBe(false);
    expect(can(u(['clinician']), 'order.write')).toBe(true);
  });
  it('never lets the data viewer run named reports', () => {
    expect(can(u(['data_viewer']), 'reports.run')).toBe(false);
  });
  it('names only known actions', () => {
    for (const acts of Object.values(ROLE_ACTIONS)) for (const a of Object.keys(acts)) expect(ACTIONS).toContain(a);
  });
});

describe('merge moves the new records', () => {
  it('carries orders, vitals and lists to the kept record', () => {
    const data = { patients: [{ id: 'k', mrn: 'K' }, { id: 'd', mrn: 'D' }], orders: [{ patientId: 'd' }], vitals: [{ patientId: 'd' }], lists: [{ patientIds: ['d', 'k'] }] };
    const r = mergePatients(data, 'k', 'd', 'u');
    expect(r.orders[0].patientId).toBe('k');
    expect(r.vitals[0].patientId).toBe('k');
    expect(r.lists[0].patientIds).toEqual(['k']);
  });
});
