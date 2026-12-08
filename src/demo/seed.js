import { makeMrn } from '../lib/identity.js';

// Sample data for the demo build. Every name, number and record here is
// made up. The demo runs with no server and keeps its changes in this
// browser's localStorage only.

const DAY = 864e5;
const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString().slice(0, 10);
const monthsAgo = (m) => iso(m * 30.44 * DAY);

export const FACILITY = { id: 'f1', name: 'Al Amal Children’s Clinic', clinics: [{ id: 'c-ped', name: 'Pediatrics OPD', specialty: 'pediatrics' }] };

export const STAFF = [
  { uid: 'u-rec', name: 'Hiba Osman', roles: ['receptionist'], facilities: ['f1'] },
  { uid: 'u-nur', name: 'Amna Yousif', roles: ['nurse'], facilities: ['f1'] },
  { uid: 'u-doc', name: 'Dr. Tarig Elamin', roles: ['clinician'], facilities: ['f1'] },
  { uid: 'u-doc2', name: 'Dr. Rania Babiker', roles: ['clinician'], facilities: ['f1'] },
  { uid: 'u-lead', name: 'Dr. Salma Hamid', roles: ['clinic_lead', 'clinician'], facilities: ['f1'] },
  { uid: 'u-data', name: 'Programme analyst', roles: ['data_viewer'], facilities: [] },
];

// weights: [months ago, kg]
const P = (id, mrn, name, sex, ageMonths, guardian, phone, allergies, problems, weights, vaccines = {}, ids = []) => ({
  id, mrn, name, sex, dob: monthsAgo(ageMonths), guardian, phone, allergies, problems, facilityId: 'f1', vaccines, ids,
  growth: weights.map(([ago, kg]) => ({ date: monthsAgo(ago), weight: kg })),
});

export const PATIENTS = [
  P('p1', makeMrn(184), 'Mohamed Abdelrahim', 'male', 14, 'Fatima Ali (mother)', '0912 000 184', ['Penicillin'], ['Recurrent wheeze'], [[8, 7.9], [5, 8.6], [2, 9.1], [0.5, 9.3]], { bcg: 1, opv: 4, penta: 3, pcv: 3, rota: 2, ipv: 1, measles: 1 }, [{ type: 'national', value: '11920481' }]),
  P('p2', makeMrn(201), 'Reem Elsadig', 'female', 7, 'Nada Hassan (mother)', '0912 000 201', [], [], [[6, 3.4], [4, 5.4], [2, 6.4], [0.3, 6.6]], { bcg: 1, opv: 3, penta: 2, pcv: 2, rota: 2 }),
  P('p3', makeMrn(215), 'Omer Khalid', 'male', 31, 'Khalid Omer (father)', '0912 000 215', [], ['Sickle cell disease'], [[12, 10.4], [6, 11.6], [3, 12.0], [1, 12.1]], { bcg: 1, opv: 4, penta: 3, pcv: 3, rota: 2, ipv: 1, measles: 2 }),
  P('p4', makeMrn(232), 'Malaz Abdalla', 'female', 22, 'Sara Ahmed (mother)', '0912 000 232', ['Peanut'], [], [[10, 8.0], [6, 8.3], [3, 8.4], [1, 8.3]], { bcg: 1, opv: 3, penta: 2, pcv: 2, rota: 2 }),
  P('p5', makeMrn(240), 'Yousif Mustafa', 'male', 4, 'Hawa Adam (mother)', '0912 000 240', [], [], [[4, 3.1], [2, 5.0], [1, 5.9]], { bcg: 1, opv: 1 }),
  P('p6', makeMrn(257), 'Tasneem Ibrahim', 'female', 46, 'Ibrahim Saleh (father)', '0912 000 257', [], ['Asthma'], [[18, 12.0], [9, 13.6], [3, 14.9]], { bcg: 1, opv: 4, penta: 3, pcv: 3, rota: 2, ipv: 1, measles: 2 }),
  P('p7', makeMrn(263), 'Ahmed Elnour', 'male', 10, 'Amal Musa (mother)', '0912 000 263', [], [], [[8, 5.5], [5, 6.4], [2, 6.9], [0.4, 6.7]], { bcg: 1, opv: 4, penta: 3, pcv: 3, rota: 2, ipv: 1 }),
  P('p8', makeMrn(271), 'Lina Mahgoub', 'female', 2, 'Rasha Ali (mother)', '0912 000 271', [], [], [[2, 3.0], [1, 4.0]], { bcg: 1, opv: 1 }),
  // A second record of the same child, made at another visit with a different spelling: try Merge on either record.
  P('p9', makeMrn(298), 'Mohammed Abdel Rahim', 'male', 14, 'Fatima Ali (mother)', '0912000184', [], [], [[11, 7.2]], { bcg: 1, opv: 2, penta: 1 }),
];

// Past visits, newest first, for the timeline.
export const ENCOUNTERS = [
  { id: 'e1', patientId: 'p1', date: iso(14 * DAY), by: 'Dr. Tarig Elamin', signed: true, values: { temp: 37.9, weight: 9.2, length: 76, classification: ['cough_cold'], plan: 'Salbutamol inhaler with spacer. Return if breathing is fast.' } },
  { id: 'e2', patientId: 'p1', date: iso(60 * DAY), by: 'Dr. Rania Babiker', signed: true, values: { temp: 36.8, weight: 9.1, length: 75, classification: ['no_dehydration'], plan: 'ORS and zinc for 10 days.' } },
  { id: 'e3', patientId: 'p4', date: iso(30 * DAY), by: 'Dr. Salma Hamid', signed: true, values: { temp: 37.1, weight: 8.3, length: 79, muac: 121, classification: ['mam'], plan: 'Enrolled in supplementary feeding. Review in 2 weeks.' } },
  { id: 'e4', patientId: 'p3', date: iso(21 * DAY), by: 'Dr. Tarig Elamin', signed: true, values: { temp: 38.6, weight: 12.1, length: 89, classification: ['fever_no_malaria'], plan: 'Paracetamol. Hydroxyurea continued. Haematology review booked.' } },
];

const MIN = 60000;
// The day's queue. stepSince: when the patient entered the current step.
export const TICKETS = [
  { id: 't1', no: 'A-012', patientId: 'p7', step: 'checkin', arrivedAt: Date.now() - 6 * MIN, stepSince: Date.now() - 6 * MIN, triage: null, reason: 'Fever 3 days' },
  { id: 't2', no: 'A-011', patientId: 'p2', step: 'triage', arrivedAt: Date.now() - 18 * MIN, stepSince: Date.now() - 9 * MIN, triage: null, reason: 'Vaccination, 6-month review' },
  { id: 't3', no: 'A-009', patientId: 'p4', step: 'waiting', arrivedAt: Date.now() - 41 * MIN, stepSince: Date.now() - 27 * MIN, triage: { level: 'priority', dangerSigns: [], vitals: { temp: 37.4, weight: 8.2, muac: 118 } }, reason: 'Malnutrition follow-up' },
  { id: 't4', no: 'A-010', patientId: 'p6', step: 'waiting', arrivedAt: Date.now() - 35 * MIN, stepSince: Date.now() - 22 * MIN, triage: { level: 'routine', dangerSigns: [], vitals: { temp: 37.0, weight: 15.0 } }, reason: 'Asthma review' },
  { id: 't5', no: 'A-008', patientId: 'p5', step: 'consult', arrivedAt: Date.now() - 52 * MIN, stepSince: Date.now() - 11 * MIN, triage: { level: 'emergency', dangerSigns: ['cannot_drink'], vitals: { temp: 38.9, weight: 5.8, spo2: 91 } }, reason: 'Not feeding, fever', clinician: 'Dr. Tarig Elamin' },
  { id: 't6', no: 'A-006', patientId: 'p3', step: 'done', arrivedAt: Date.now() - 95 * MIN, stepSince: Date.now() - 20 * MIN, triage: { level: 'routine', dangerSigns: [], vitals: { temp: 37.2 } }, reason: 'Sickle cell review' },
  { id: 't7', no: 'A-007', patientId: 'p8', step: 'done', arrivedAt: Date.now() - 80 * MIN, stepSince: Date.now() - 31 * MIN, triage: { level: 'routine', dangerSigns: [], vitals: { temp: 36.9 } }, reason: 'Newborn check' },
];

const at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); };
export const APPOINTMENTS = [
  { id: 'a1', patientId: 'p1', at: at(11, 0), clinician: 'Dr. Tarig Elamin', reason: 'Wheeze follow-up', status: 'booked' },
  { id: 'a2', patientId: 'p6', at: at(9, 30), clinician: 'Dr. Rania Babiker', reason: 'Asthma review', status: 'arrived' },
  { id: 'a3', patientId: 'p4', at: at(9, 0), clinician: 'Dr. Salma Hamid', reason: 'Malnutrition follow-up', status: 'arrived' },
  { id: 'a4', patientId: 'p2', at: at(10, 0), clinician: 'Dr. Rania Babiker', reason: '6-month vaccines', status: 'arrived' },
  { id: 'a5', patientId: 'p3', at: at(12, 30), clinician: 'Dr. Tarig Elamin', reason: 'Haematology results', status: 'booked' },
  { id: 'a6', patientId: 'p8', at: at(13, 0), clinician: 'Dr. Salma Hamid', reason: 'Jaundice check', status: 'booked' },
];
