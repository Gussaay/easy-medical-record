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
  { uid: 'u-lab', name: 'Mazin Ali', roles: ['lab_tech'], facilities: ['f1'] },
  { uid: 'u-pha', name: 'Eman Siddig', roles: ['pharmacist'], facilities: ['f1'] },
  { uid: 'u-adm', name: 'Osman Bashir', roles: ['facility_admin'], facilities: ['f1'] },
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
  P('p10', makeMrn(305), 'Musab Hamza', 'male', 38, 'Hamza Idris (father)', '0912 000 305', [], [], [[6, 12.8], [0.1, 12.6]], { bcg: 1, opv: 4, penta: 3, pcv: 3, rota: 2, ipv: 1, measles: 2 }),
  P('p11', makeMrn(312), 'Aya Siddig', 'female', 9, 'Mona Ahmed (mother)', '0912 000 312', ['Sulfa'], [], [[5, 5.6], [2, 5.9], [0.2, 5.4]], { bcg: 1, opv: 3, penta: 2, pcv: 2, rota: 2 }),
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

// --- Added with the OpenMRS-style chart. All made up. ---
const H = 3600e3;
const ago = (ms) => Date.now() - ms;

// Visits group what happened on one occasion. Open ones have no end.
export const VISITS = [
  ...TICKETS.map((t) => ({ id: `v-${t.id}`, patientId: t.patientId, type: t.triage?.level === 'emergency' ? 'emergency' : 'opd', locationId: 'loc-opd', start: t.arrivedAt, end: t.step === 'done' ? t.stepSince : null })),
  { id: 'v-in1', patientId: 'p10', type: 'inpatient', locationId: 'loc-ward', start: ago(2 * DAY), end: null },
  { id: 'v-in2', patientId: 'p11', type: 'inpatient', locationId: 'loc-ward', start: ago(5 * DAY), end: null },
  { id: 'v-old1', patientId: 'p1', type: 'opd', locationId: 'loc-opd', start: ago(14 * DAY), end: ago(14 * DAY - 2 * H) },
  { id: 'v-old2', patientId: 'p1', type: 'opd', locationId: 'loc-opd', start: ago(60 * DAY), end: ago(60 * DAY - H) },
  { id: 'v-old3', patientId: 'p4', type: 'opd', locationId: 'loc-opd', start: ago(30 * DAY), end: ago(30 * DAY - H) },
  { id: 'v-old4', patientId: 'p3', type: 'opd', locationId: 'loc-opd', start: ago(21 * DAY), end: ago(21 * DAY - 3 * H) },
];

export const VITALS = [
  { id: 'vs1', patientId: 'p1', at: ago(60 * DAY), by: 'Amna Yousif', temp: 36.8, hr: 118, rr: 32, spo2: 98, weight: 9.1, height: 75 },
  { id: 'vs2', patientId: 'p1', at: ago(14 * DAY), by: 'Amna Yousif', temp: 37.9, hr: 132, rr: 44, spo2: 95, weight: 9.2, height: 76 },
  { id: 'vs3', patientId: 'p10', at: ago(2 * DAY), by: 'Amna Yousif', temp: 39.2, hr: 150, rr: 52, spo2: 88, weight: 12.6, height: 94 },
  { id: 'vs4', patientId: 'p10', at: ago(1 * DAY), by: 'Amna Yousif', temp: 38.4, hr: 136, rr: 44, spo2: 93, weight: 12.6 },
  { id: 'vs5', patientId: 'p10', at: ago(3 * H), by: 'Amna Yousif', temp: 37.4, hr: 118, rr: 36, spo2: 96 },
  { id: 'vs6', patientId: 'p11', at: ago(5 * DAY), by: 'Amna Yousif', temp: 35.9, hr: 140, rr: 40, spo2: 97, weight: 5.4, height: 66, muac: 104 },
  { id: 'vs7', patientId: 'p11', at: ago(1 * DAY), by: 'Amna Yousif', temp: 36.7, hr: 128, rr: 36, spo2: 98, weight: 5.6, muac: 107 },
  { id: 'vs8', patientId: 'p4', at: ago(30 * DAY), by: 'Amna Yousif', temp: 37.1, hr: 120, rr: 30, spo2: 99, weight: 8.3, height: 79, muac: 121 },
];

export const CONDITIONS_SEED = [
  { id: 'c1', patientId: 'p1', code: 'R06.2', name: 'Recurrent wheeze', onset: monthsAgo(6), status: 'active' },
  { id: 'c2', patientId: 'p3', code: 'D57.1', name: 'Sickle cell disease', onset: monthsAgo(24), status: 'active' },
  { id: 'c3', patientId: 'p6', code: 'J45.9', name: 'Asthma', onset: monthsAgo(20), status: 'active' },
  { id: 'c4', patientId: 'p4', code: 'E44.0', name: 'Moderate acute malnutrition', onset: monthsAgo(1), status: 'active' },
  { id: 'c5', patientId: 'p10', code: 'J18.9', name: 'Pneumonia', onset: iso(2 * DAY), status: 'active' },
  { id: 'c6', patientId: 'p11', code: 'E43', name: 'Severe acute malnutrition', onset: iso(6 * DAY), status: 'active' },
  { id: 'c7', patientId: 'p1', code: 'H66.9', name: 'Otitis media', onset: monthsAgo(5), status: 'inactive', resolved: monthsAgo(4) },
];

const rx = (id, patientId, drugId, dose, unit, route, frequency, durationDays, atMs, by, extra = {}) => ({ id, kind: 'drug', patientId, drugId, dose, unit, route, frequency, durationDays, at: ago(atMs), by, status: 'active', fulfillment: 'new', quantity: extra.quantity || 1, ...extra });
const lab = (id, patientId, testId, urgency, atMs, by, fulfillment = 'new') => ({ id, kind: 'lab', patientId, testId, urgency, at: ago(atMs), by, status: 'active', fulfillment });
export const ORDERS = [
  rx('o1', 'p1', 'salb-inh', 2, 'puff', 'inhaled', 'prn', 30, 14 * DAY, 'Dr. Tarig Elamin', { fulfillment: 'dispensed' }),
  rx('o2', 'p3', 'hydroxyurea', 250, 'mg', 'oral', 'od', 90, 21 * DAY, 'Dr. Tarig Elamin', { fulfillment: 'dispensed', quantity: 90 }),
  rx('o3', 'p3', 'folic', 5, 'mg', 'oral', 'od', 90, 21 * DAY, 'Dr. Tarig Elamin', { fulfillment: 'dispensed', quantity: 90 }),
  rx('o4', 'p10', 'ceftri', 1000, 'mg', 'IV', 'od', 5, 2 * DAY, 'Dr. Salma Hamid', { fulfillment: 'dispensed', quantity: 5 }),
  rx('o5', 'p10', 'pcm-syr', 180, 'mg', 'oral', 'q6h', 3, 2 * DAY, 'Dr. Salma Hamid', { fulfillment: 'dispensed' }),
  rx('o6', 'p11', 'f75', 100, 'mL', 'oral', 'q8h', 7, 5 * DAY, 'Dr. Salma Hamid', { fulfillment: 'dispensed', quantity: 21 }),
  rx('o7', 'p11', 'amox-susp', 230, 'mg', 'oral', 'bd', 7, 5 * DAY, 'Dr. Salma Hamid', { fulfillment: 'dispensed' }),
  rx('o8', 'p4', 'rutf', 1, 'sachet', 'oral', 'od', 14, 30 * DAY, 'Dr. Salma Hamid', { status: 'completed', fulfillment: 'dispensed', quantity: 14 }),
  rx('o9', 'p5', 'pcm-syr', 90, 'mg', 'oral', 'q6h', 3, 30 * 60000, 'Dr. Tarig Elamin'),
  rx('o10', 'p5', 'amp', 300, 'mg', 'IV', 'q6h', 5, 30 * 60000, 'Dr. Tarig Elamin', { quantity: 20 }),
  rx('o11', 'p5', 'genta', 45, 'mg', 'IV', 'od', 5, 30 * 60000, 'Dr. Tarig Elamin', { quantity: 5 }),
  lab('l1', 'p5', 'cbc', 'stat', 30 * 60000, 'Dr. Tarig Elamin'),
  lab('l2', 'p5', 'mrdt', 'stat', 30 * 60000, 'Dr. Tarig Elamin'),
  lab('l3', 'p5', 'glu', 'stat', 30 * 60000, 'Dr. Tarig Elamin', 'in_progress'),
  lab('l4', 'p6', 'cbc', 'routine', 20 * 60000, 'Dr. Rania Babiker'),
  lab('l5', 'p3', 'cbc', 'routine', 21 * DAY, 'Dr. Tarig Elamin', 'completed'),
  lab('l6', 'p10', 'cbc', 'stat', 2 * DAY, 'Dr. Salma Hamid', 'completed'),
  lab('l7', 'p10', 'crp', 'stat', 2 * DAY, 'Dr. Salma Hamid', 'completed'),
  lab('l8', 'p11', 'glu', 'stat', 5 * DAY, 'Dr. Salma Hamid', 'completed'),
  lab('l9', 'p11', 'lytes', 'routine', 5 * DAY, 'Dr. Salma Hamid', 'completed'),
  lab('l10', 'p3', 'cbc', 'routine', 90 * DAY, 'Dr. Rania Babiker', 'completed'),
].map((o) => (o.kind === 'lab' && o.fulfillment === 'completed' ? { ...o, status: 'completed' } : o));

export const RESULTS = [
  { id: 'r1', orderId: 'l5', patientId: 'p3', testId: 'cbc', at: ago(21 * DAY - 2 * H), by: 'Mazin Ali', values: { hb: 7.4, wbc: 13.2, plt: 410 } },
  { id: 'r0', orderId: 'l10', patientId: 'p3', testId: 'cbc', at: ago(90 * DAY - 2 * H), by: 'Mazin Ali', values: { hb: 7.9, wbc: 11.8, plt: 380 } },
  { id: 'r2', orderId: 'l6', patientId: 'p10', testId: 'cbc', at: ago(2 * DAY - H), by: 'Mazin Ali', values: { hb: 10.9, wbc: 21.4, plt: 320 } },
  { id: 'r3', orderId: 'l7', patientId: 'p10', testId: 'crp', at: ago(2 * DAY - H), by: 'Mazin Ali', values: { crp: 86 } },
  { id: 'r4', orderId: 'l8', patientId: 'p11', testId: 'glu', at: ago(5 * DAY - H), by: 'Mazin Ali', values: { glu: 2.9 } },
  { id: 'r5', orderId: 'l9', patientId: 'p11', testId: 'lytes', at: ago(5 * DAY - 2 * H), by: 'Mazin Ali', values: { na: 131, k: 3.1 } },
];

export const ADMISSIONS = [
  { id: 'ad1', patientId: 'p10', wardId: 'w-ped', bed: 'A2', status: 'admitted', admittedAt: ago(2 * DAY), reason: 'Severe pneumonia, SpO₂ 88%', by: 'Dr. Salma Hamid' },
  { id: 'ad2', patientId: 'p11', wardId: 'w-ped', bed: 'B4', status: 'admitted', admittedAt: ago(5 * DAY), reason: 'SAM with complications, hypoglycaemia', by: 'Dr. Salma Hamid' },
  { id: 'ad3', patientId: 'p5', wardId: 'w-ped', bed: null, status: 'requested', requestedAt: ago(12 * 60000), reason: 'Possible sepsis, not feeding', by: 'Dr. Tarig Elamin' },
];

export const ENROLLMENTS = [
  { id: 'en1', patientId: 'p4', programId: 'tsfp', enrolled: iso(30 * DAY), state: 'Follow-up' },
  { id: 'en2', patientId: 'p3', programId: 'scd', enrolled: monthsAgo(24), state: 'On hydroxyurea' },
  { id: 'en3', patientId: 'p6', programId: 'asthma', enrolled: monthsAgo(18), state: 'Controlled' },
  { id: 'en4', patientId: 'p11', programId: 'otp', enrolled: iso(5 * DAY), state: 'Admitted' },
  { id: 'en5', patientId: 'p1', programId: 'epi', enrolled: monthsAgo(14), state: 'Active' },
];

export const NOTES = [
  { id: 'n1', patientId: 'p10', type: 'Progress note', at: ago(20 * H), by: 'Dr. Salma Hamid', text: 'Day 2 of ceftriaxone. Fever settling, oxygen weaned to 1 L/min. Feeding better. Continue IV antibiotics, recheck CRP tomorrow.', diagnoses: ['J18.9'] },
  { id: 'n2', patientId: 'p11', type: 'Nursing note', at: ago(6 * H), by: 'Amna Yousif', text: 'Took full F-75 feeds overnight. No vomiting. Glucose 4.6 at 06:00. Kept warm.', diagnoses: [] },
];

export const LISTS = [
  { id: 'li1', name: 'Malnutrition follow-up', description: 'Children in TSFP or OTP to review this month', owner: 'u-lead', shared: true, patientIds: ['p4', 'p11'] },
  { id: 'li2', name: 'My inpatients', description: '', owner: 'u-doc', shared: false, patientIds: ['p10', 'p11'] },
];

const batch = (lot, qty, monthsAhead) => ({ lot, qty, expiry: new Date(Date.now() + monthsAhead * 30.44 * DAY).toISOString().slice(0, 10) });
export const STOCK = [
  { id: 'amox-susp', reorder: 20, batches: [batch('AM2405', 34, 14), batch('AM2311', 6, 2)] },
  { id: 'pcm-syr', reorder: 30, batches: [batch('PC2402', 62, 18)] },
  { id: 'ibu-susp', reorder: 10, batches: [batch('IB2401', 14, 9)] },
  { id: 'ors', reorder: 100, batches: [batch('OR2406', 240, 20)] },
  { id: 'zinc', reorder: 100, batches: [batch('ZN2404', 85, 11)] },
  { id: 'salb-inh', reorder: 10, batches: [batch('SB2403', 8, 7)] },
  { id: 'al', reorder: 60, batches: [batch('AL2402', 180, 10)] },
  { id: 'ctx', reorder: 15, batches: [batch('CT2310', 22, 1)] },
  { id: 'ceftri', reorder: 30, batches: [batch('CF2405', 48, 16)] },
  { id: 'amp', reorder: 40, batches: [batch('AP2404', 70, 12)] },
  { id: 'genta', reorder: 30, batches: [batch('GN2402', 26, 8)] },
  { id: 'rutf', reorder: 150, batches: [batch('RU2406', 420, 15)] },
  { id: 'f75', reorder: 40, batches: [batch('F72405', 36, 6)] },
  { id: 'vita', reorder: 50, batches: [batch('VA2401', 130, 13)] },
  { id: 'iron', reorder: 15, batches: [batch('FE2403', 19, 10)] },
  { id: 'folic', reorder: 100, batches: [batch('FO2402', 300, 22)] },
  { id: 'hydroxyurea', reorder: 90, batches: [batch('HU2403', 0, 12)] },
  { id: 'pred', reorder: 50, batches: [batch('PR2404', 110, 17)] },
];
