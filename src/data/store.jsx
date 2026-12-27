// store.jsx
//
// The data layer the screens talk to. It is a reducer kept in
// localStorage on this device until Firestore rules/sync are deployed. Phase 2 swaps the body of each action for a Firestore write
// (with the offline persistent cache, as in the Child Health app), and the
// screens do not change. Every action also appends to an audit list, the way
// the audit Cloud Function will.

import { newLadder, applyOutcome } from '../lib/foodLadders.js';
import { newPackage, useSession } from '../lib/packages.js';
import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { isProductionMode } from '../lib/production.js';
import { pushClinicState, subscribeClinicState, watchProdAuth } from '../lib/firestoreSync.js';
// No demo seed: the clinic starts empty and real records are added by staff.
// Catalogues (drugs, lab tests, locations) live in demo/catalog.js — reference
// data, not patients.
export const FACILITY = { id: 'f1', name: 'عيادة الأطفال', clinics: [{ id: 'c-ped', name: 'Pediatrics OPD', specialty: 'pediatrics' }] };
export const STAFF = [
  { uid: 'u-clinic', name: 'د. قصي', roles: ['clinic_lead', 'clinician', 'receptionist', 'nurse', 'lab_tech', 'pharmacist', 'facility_admin', 'template_approver'], facilities: ['f1'] },
];
import { takeFromBatches, drugById, testById, resultFlags } from '../lib/orders.js';
import { nextStep, effectiveLevel } from '../lib/triage.js';
import { createSession } from '../lib/telemed.js';
import { makeMrn, mergePatients } from '../lib/identity.js';
import { toObservations, notifiableHits } from '../lib/templateEngine.js';
import ped from '../templates/pediatrics.v1.json';

const KEY = 'emr-clinic-v1'; // new key: old demo localStorage is never loaded
const EMPTY = { telemed: [], obs: [], alerts: [], visits: [], vitals: [], conditions: [], orders: [], results: [], dispenses: [], admissions: [], enrollments: [], notes: [], attachments: [], lists: [], stock: [], vaccineLog: [], theme: 'light', locationId: 'loc-opd', facilityName: '', visitFee: 0, charges: [], foodLadders: [], packages: [], encounters: [], tickets: [], appointments: [], patients: [], clinics: [], departments: [], doctors: [], activeClinicId: '' };
// Real clinic start: no sample patients, visits, orders or counts.
const fresh = () => ({ ...EMPTY, audit: [], userId: 'u-clinic', lang: 'ar' });

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.patients ? { ...EMPTY, ...s } : fresh(); } catch { return fresh(); }
}
const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const who = (s) => STAFF.find((u) => u.uid === s.userId)?.name;
const openVisit = (s, patientId) => s.visits.find((v) => v.patientId === patientId && !v.end);

const log = (s, what, target) => [{ at: Date.now(), who: s.userId, what, target }, ...s.audit].slice(0, 500);

function reducer(s, a) {
  switch (a.type) {
    case 'sync': return { ...a.state, userId: s.userId, lang: s.lang, theme: s.theme, locationId: s.locationId };
    case 'reset': return { ...fresh(), userId: s.userId, lang: s.lang, theme: s.theme };
    case 'proposeTemplate': return { ...s, audit: log(s, `proposed template ${a.id} v${a.version}`, a.id) };
    case 'setTheme': return { ...s, theme: a.theme };
    case 'addClinic': { const c = { id: uid('clinic-'), type: a.clinic.type === 'virtual' ? 'virtual' : 'physical', name: a.clinic.name || '', address: a.clinic.address || '', phone: a.clinic.phone || '', hours: a.clinic.hours || '', createdAt: Date.now() }; return { ...s, clinics: [...(s.clinics || []), c], activeClinicId: s.activeClinicId || c.id, audit: log(s, `added ${c.type} clinic ${c.name}`, c.id) }; }
    case 'updateClinic': return { ...s, clinics: (s.clinics || []).map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) };
    case 'setActiveClinic': return { ...s, activeClinicId: a.id };
    case 'addDepartment': { const d = { id: uid('dept-'), clinicId: a.department.clinicId || s.activeClinicId, name: a.department.name || '' }; return { ...s, departments: [...(s.departments || []), d], audit: log(s, `added department ${d.name}`, d.id) }; }
    case 'addDoctor': { const d = { id: uid('doc-'), clinicId: a.doctor.clinicId || s.activeClinicId, departmentId: a.doctor.departmentId || '', name: a.doctor.name || '', specialty: a.doctor.specialty || '' }; return { ...s, doctors: [...(s.doctors || []), d], audit: log(s, `added doctor ${d.name}`, d.id) }; }
    case 'setFacilityName': return { ...s, facilityName: a.name };
    case 'setVisitFee': return { ...s, visitFee: Math.max(0, Number(a.fee) || 0) };
    case 'voidCharge': return { ...s, charges: s.charges.map((c) => (c.id === a.id ? { ...c, voided: true } : c)), audit: log(s, 'voided a charge', a.id) };
    case 'setLocation': return { ...s, locationId: a.locationId };

    // Visits
    case 'startVisit': {
      if (openVisit(s, a.patientId)) return s;
      const v = { id: uid('v'), patientId: a.patientId, type: a.visitType || 'opd', locationId: a.locationId || s.locationId, start: Date.now(), end: null };
      return { ...s, visits: [v, ...s.visits], audit: log(s, `started ${v.type} visit`, a.patientId) };
    }
    case 'endVisit': return { ...s, visits: s.visits.map((v) => (v.id === a.visitId ? { ...v, end: Date.now() } : v)), audit: log(s, 'ended visit', a.patientId) };

    // Chart
    case 'recordVitals': {
      const v = { id: uid('vs'), patientId: a.patientId, at: Date.now(), by: who(s), ...a.vitals };
      const patients = a.vitals.weight ? s.patients.map((p) => (p.id === a.patientId ? { ...p, growth: [...p.growth, { date: new Date().toISOString().slice(0, 10), weight: Number(a.vitals.weight) }] } : p)) : s.patients;
      return { ...s, patients, vitals: [...s.vitals, v], audit: log(s, 'recorded vitals', a.patientId) };
    }
    case 'addCondition': return { ...s, conditions: [{ id: uid('c'), status: 'active', ...a.condition, by: who(s) }, ...s.conditions], audit: log(s, `added condition ${a.condition.code}`, a.condition.patientId) };
    case 'setCondition': return { ...s, conditions: s.conditions.map((c) => (c.id === a.id ? { ...c, status: a.status, resolved: a.status === 'inactive' ? new Date().toISOString().slice(0, 10) : undefined } : c)), audit: log(s, `marked condition ${a.status}`, a.id) };
    case 'saveAllergy': {
      const patients = s.patients.map((p) => {
        if (p.id !== a.patientId) return p;
        const details = [...(p.allergyDetails || []).filter((x) => x.allergen !== a.allergy.allergen), a.allergy];
        const names = [...new Set([...(p.allergies || []).filter((n) => n !== a.allergy.allergen), a.allergy.allergen])];
        return { ...p, allergyDetails: details, allergies: names };
      });
      return { ...s, patients, audit: log(s, `recorded allergy ${a.allergy.allergen}`, a.patientId) };
    }
    case 'removeAllergy': {
      const patients = s.patients.map((p) => (p.id === a.patientId ? { ...p, allergies: (p.allergies || []).filter((n) => n !== a.allergen), allergyDetails: (p.allergyDetails || []).filter((x) => x.allergen !== a.allergen) } : p));
      return { ...s, patients, audit: log(s, `removed allergy ${a.allergen}`, a.patientId) };
    }
    case 'addNote': return { ...s, notes: [{ id: uid('n'), at: Date.now(), by: who(s), ...a.note }, ...s.notes], audit: log(s, `wrote ${a.note.type || 'note'}`, a.note.patientId) };
    case 'addAttachment': return { ...s, attachments: [{ id: uid('f'), at: Date.now(), by: who(s), ...a.file }, ...s.attachments], audit: log(s, 'added attachment', a.file.patientId) };
    case 'voidAttachment': return { ...s, attachments: s.attachments.map((f) => (f.id === a.id ? { ...f, voided: true } : f)), audit: log(s, 'removed attachment', a.id) };
    case 'giveVaccine': {
      const patients = s.patients.map((p) => (p.id === a.patientId ? { ...p, vaccines: { ...p.vaccines, [a.vaccine]: (p.vaccines?.[a.vaccine] || 0) + 1 } } : p));
      return { ...s, patients, vaccineLog: [{ id: uid('vx'), patientId: a.patientId, vaccine: a.vaccine, dose: a.dose, date: a.date, lot: a.lot, by: who(s) }, ...s.vaccineLog], audit: log(s, `gave ${a.vaccine} ${a.dose}`, a.patientId) };
    }

    // Orders: the basket is signed as one act.
    case 'placeOrders': {
      const v = openVisit(s, a.patientId);
      const orders = a.orders.map((o) => ({ ...o, id: uid('o'), patientId: a.patientId, visitId: v?.id, at: Date.now(), by: who(s), status: 'active', fulfillment: 'new' }));
      return { ...s, orders: [...orders, ...s.orders], audit: log(s, `signed ${orders.length} order${orders.length > 1 ? 's' : ''}`, a.patientId) };
    }
    case 'stopOrder': return { ...s, orders: s.orders.map((o) => (o.id === a.id ? { ...o, status: 'discontinued', stoppedAt: Date.now(), stoppedBy: who(s), stopReason: a.reason } : o)), audit: log(s, 'discontinued order', a.id) };

    // Laboratory
    case 'labPickUp': return { ...s, orders: s.orders.map((o) => (o.id === a.id ? { ...o, fulfillment: 'in_progress', collectedAt: Date.now(), collectedBy: who(s) } : o)), audit: log(s, 'took sample', a.id) };
    case 'labReject': return { ...s, orders: s.orders.map((o) => (o.id === a.id ? { ...o, fulfillment: 'rejected', status: 'completed', rejectReason: a.reason } : o)), audit: log(s, 'rejected lab order', a.id) };
    case 'labResult': {
      const o = s.orders.find((x) => x.id === a.id);
      const r = { id: uid('r'), orderId: a.id, patientId: o.patientId, testId: o.testId, at: Date.now(), by: who(s), values: a.values };
      const flagged = resultFlags(testById(o.testId), a.values);
      const alerts = flagged.some((f) => f.flag === 'critical') ? [{ id: uid('al'), at: Date.now(), patientId: o.patientId, disease: `Critical ${testById(o.testId)?.name} result`, by: who(s), status: 'new', kind: 'lab' }, ...s.alerts] : s.alerts;
      return { ...s, results: [r, ...s.results], alerts, orders: s.orders.map((x) => (x.id === a.id ? { ...x, fulfillment: 'completed', status: 'completed', fulfilledAt: Date.now() } : x)), audit: log(s, 'entered lab result', o.patientId) };
    }

    // Pharmacy
    case 'dispense': {
      const o = s.orders.find((x) => x.id === a.id);
      let stock = s.stock;
      const item = s.stock.find((x) => x.id === o.drugId);
      if (item) {
        const batches = takeFromBatches(item.batches, a.quantity);
        if (!batches) return s;
        stock = s.stock.map((x) => (x.id === item.id ? { ...x, batches } : x));
      }
      const d = { id: uid('d'), orderId: o.id, patientId: o.patientId, drugId: o.drugId, quantity: a.quantity, at: Date.now(), by: who(s), note: a.note };
      return { ...s, stock, dispenses: [d, ...s.dispenses], orders: s.orders.map((x) => (x.id === a.id ? { ...x, fulfillment: 'dispensed' } : x)), audit: log(s, `dispensed ${a.quantity} ${drugById(o.drugId)?.dispense || ''}`, o.patientId) };
    }
    case 'pauseRx': return { ...s, orders: s.orders.map((o) => (o.id === a.id ? { ...o, fulfillment: a.fulfillment, pharmacyNote: a.note } : o)), audit: log(s, `marked prescription ${a.fulfillment}`, a.id) };
    case 'receiveStock': return { ...s, stock: s.stock.map((x) => (x.id === a.id ? { ...x, batches: [...x.batches, { lot: a.lot, qty: Number(a.qty), expiry: a.expiry }] } : x)), audit: log(s, `received ${a.qty} of ${a.id}`, a.id) };
    case 'adjustStock': return { ...s, stock: s.stock.map((x) => (x.id === a.id ? { ...x, reorder: Number(a.reorder) } : x)), audit: log(s, 'changed reorder level', a.id) };

    // Wards
    case 'requestAdmission': return { ...s, admissions: [{ id: uid('ad'), patientId: a.patientId, wardId: a.wardId, bed: null, status: 'requested', requestedAt: Date.now(), reason: a.reason, by: who(s) }, ...s.admissions], audit: log(s, 'requested admission', a.patientId) };
    case 'admit': {
      const ad = s.admissions.find((x) => x.id === a.id);
      let visits = s.visits.map((v) => (v.patientId === ad.patientId && !v.end && v.type !== 'inpatient' ? { ...v, end: Date.now() } : v));
      visits = [{ id: uid('v'), patientId: ad.patientId, type: 'inpatient', locationId: 'loc-ward', start: Date.now(), end: null }, ...visits];
      const tickets = s.tickets.map((t) => (t.patientId === ad.patientId && t.step !== 'done' ? { ...t, step: 'done', stepSince: Date.now() } : t));
      return { ...s, visits, tickets, admissions: s.admissions.map((x) => (x.id === a.id ? { ...x, status: 'admitted', bed: a.bed, wardId: a.wardId || x.wardId, admittedAt: Date.now() } : x)), audit: log(s, `admitted to bed ${a.bed}`, ad.patientId) };
    }
    case 'transferBed': return { ...s, admissions: s.admissions.map((x) => (x.id === a.id ? { ...x, bed: a.bed, wardId: a.wardId } : x)), audit: log(s, `moved to bed ${a.bed}`, a.id) };
    case 'discharge': {
      const ad = s.admissions.find((x) => x.id === a.id);
      const visits = s.visits.map((v) => (v.patientId === ad.patientId && !v.end && v.type === 'inpatient' ? { ...v, end: Date.now() } : v));
      const notes = a.summary ? [{ id: uid('n'), patientId: ad.patientId, type: 'Discharge summary', at: Date.now(), by: who(s), text: a.summary, diagnoses: [] }, ...s.notes] : s.notes;
      return { ...s, visits, notes, admissions: s.admissions.map((x) => (x.id === a.id ? { ...x, status: 'discharged', dischargedAt: Date.now(), outcome: a.outcome } : x)), audit: log(s, 'discharged', ad.patientId) };
    }
    case 'cancelAdmission': return { ...s, admissions: s.admissions.map((x) => (x.id === a.id ? { ...x, status: 'cancelled' } : x)), audit: log(s, 'cancelled admission request', a.id) };

    // Programmes
    case 'startLadder': return { ...s, foodLadders: [{ id: uid('fl'), ...newLadder(a.patientId, a.protocolId) }, ...(s.foodLadders || [])], audit: log(s, `started ${a.protocolId} food ladder`, a.patientId) };
    case 'ladderReadiness': return { ...s, foodLadders: (s.foodLadders || []).map((l) => l.id === a.id ? { ...l, readiness: l.readiness.map((v, i) => i === a.index ? !v : v) } : l) };
    case 'ladderOutcome': return { ...s, foodLadders: (s.foodLadders || []).map((l) => l.id === a.id ? applyOutcome(l, a.outcome, a.note) : l), audit: log(s, `food ladder ${a.outcome}`, a.id) };
    case 'buyPackage': return { ...s, packages: [{ id: uid('pkg'), ...newPackage(a.patientId, a.pkg) }, ...(s.packages || [])], audit: log(s, `sold package ${a.pkg.name}`, a.patientId) };
    case 'usePackageSession': return { ...s, packages: (s.packages || []).map((x) => x.id === a.id ? useSession(x) : x) };
    case 'ladderResume': return { ...s, foodLadders: (s.foodLadders || []).map((l) => l.id === a.id ? { ...l, status: 'active' } : l) };
    case 'enroll': return { ...s, enrollments: [{ id: uid('en'), ...a.enrollment }, ...s.enrollments], audit: log(s, `enrolled in ${a.enrollment.programId}`, a.enrollment.patientId) };
    case 'programState': return { ...s, enrollments: s.enrollments.map((e) => (e.id === a.id ? { ...e, state: a.state } : e)), audit: log(s, `programme state ${a.state}`, a.id) };
    case 'completeProgram': return { ...s, enrollments: s.enrollments.map((e) => (e.id === a.id ? { ...e, completed: new Date().toISOString().slice(0, 10), outcome: a.outcome } : e)), audit: log(s, `programme outcome ${a.outcome}`, a.id) };

    // Patient lists
    case 'createList': { const l = { id: uid('li'), owner: s.userId, patientIds: [], shared: false, ...a.list }; return { ...s, lists: [l, ...s.lists], lastList: l.id, audit: log(s, `created list ${a.list.name}`, l.id) }; }
    case 'addToList': return { ...s, lists: s.lists.map((l) => (l.id === a.listId && !l.patientIds.includes(a.patientId) ? { ...l, patientIds: [...l.patientIds, a.patientId] } : l)), audit: log(s, 'added to list', a.patientId) };
    case 'removeFromList': return { ...s, lists: s.lists.map((l) => (l.id === a.listId ? { ...l, patientIds: l.patientIds.filter((x) => x !== a.patientId) } : l)) };
    case 'deleteList': return { ...s, lists: s.lists.filter((l) => l.id !== a.listId) };
    case 'setUser': return { ...s, userId: a.userId };
    case 'setLang': return { ...s, lang: a.lang };
    case 'viewPatient': return { ...s, audit: log(s, 'viewed record', a.patientId) };
    case 'register': {
      const n = s.patients.length + 300;
      const p = { ...a.patient, id: `p${Date.now()}`, mrn: makeMrn(n), facilityId: FACILITY.id, growth: [], allergies: a.patient.allergies || [], allergyDetails: (a.patient.allergies || []).map((n) => ({ allergen: n, category: 'drug', severity: 'unknown', reactions: [] })), problems: [], vaccines: {}, ids: a.patient.ids || [] };
      return { ...s, patients: [p, ...s.patients], audit: log(s, 'registered patient', p.id), lastCreated: p.id };
    }
    case 'updatePatient': return { ...s, patients: s.patients.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)), audit: log(s, 'updated registration details', a.id) };
    case 'checkIn': {
      const no = `A-${String(s.tickets.length + 6).padStart(3, '0')}`;
      const t = { id: `t${Date.now()}`, no, patientId: a.patientId, step: 'triage', arrivedAt: Date.now(), stepSince: Date.now(), triage: null, reason: a.reason || '' };
      const visits = openVisit(s, a.patientId) ? s.visits : [{ id: uid('v'), patientId: a.patientId, type: 'opd', locationId: 'loc-opd', start: Date.now(), end: null }, ...s.visits];
      return { ...s, tickets: [...s.tickets, t], visits, audit: log(s, 'checked in', a.patientId) };
    }
    case 'triage': {
      const tickets = s.tickets.map((t) => {
        if (t.id !== a.ticketId) return t;
        const withTriage = { ...t, triage: a.triage };
        return { ...withTriage, step: nextStep('triage', withTriage), stepSince: Date.now() };
      });
      return { ...s, tickets, audit: log(s, `triaged ${effectiveLevel({ triage: a.triage })}`, a.ticketId) };
    }
    case 'advance': {
      const user = STAFF.find((u) => u.uid === s.userId);
      const tickets = s.tickets.map((t) => (t.id === a.ticketId ? { ...t, step: nextStep(t.step, t), stepSince: Date.now(), clinician: t.step === 'waiting' ? user?.name : t.clinician } : t));
      return { ...s, tickets, audit: log(s, 'moved on', a.ticketId) };
    }
    case 'signEncounter': {
      const user = STAFF.find((u) => u.uid === s.userId);
      const e = { id: `e${Date.now()}`, patientId: a.patientId, date: new Date().toISOString().slice(0, 10), by: user?.name, signed: true, values: a.values, template: 'pediatrics@1', flags: a.flags, ...(a.telemed ? { telemed: a.telemed } : {}) };
      const patients = s.patients.map((p) => (p.id === a.patientId && a.values.weight ? { ...p, growth: [...p.growth, { date: e.date, weight: Number(a.values.weight) }] } : p));
      const tickets = s.tickets.map((t) => (t.patientId === a.patientId && t.step === 'consult' ? { ...t, step: 'done', stepSince: Date.now() } : t));
      const obs = toObservations(ped, a.values, { patientId: a.patientId, encounterId: e.id, date: e.date });
      const alerts = notifiableHits(ped, a.values).map((n) => ({ id: `al${Date.now()}${n.option}`, at: Date.now(), patientId: a.patientId, encounterId: e.id, disease: n.label.en, by: user?.name, status: 'new' }));
      let audit = log(s, 'signed visit', a.patientId);
      if (alerts.length) audit = log({ ...s, audit }, `notified ${alerts.map((x) => x.disease).join(', ')}`, a.patientId);
      // Simple billing: a signed visit raises the facility's visit fee as a
      // charge (Settings → System sets it; 0 means billing is off).
      const charges = s.visitFee > 0 ? [{ id: `ch${Date.now()}`, patientId: a.patientId, encounterId: e.id, at: Date.now(), label: 'Visit fee', amount: s.visitFee, by: user?.name }, ...(s.charges || [])] : s.charges;
      return { ...s, patients, tickets, encounters: [e, ...s.encounters], obs: [...s.obs, ...obs], alerts: [...alerts, ...s.alerts], charges, audit };
    }
    case 'book': {
      const ap = { id: `a${Date.now()}`, status: 'booked', ...a.appointment };
      return { ...s, appointments: [...s.appointments, ap], audit: log(s, 'booked appointment', a.appointment.patientId) };
    }
    case 'teleCreate': {
      const user = STAFF.find((u) => u.uid === s.userId);
      const t = createSession({ patientId: a.patientId, clinician: user?.name, mode: a.mode });
      return { ...s, telemed: [t, ...s.telemed], audit: log(s, `made a ${a.mode} visit link`, a.patientId), lastTele: t.id };
    }
    case 'merge': {
      const r = mergePatients(s, a.keepId, a.dropId, s.userId);
      return { ...s, ...r, audit: log(s, `merged ${a.dropMrn} into this record`, a.keepId) };
    }
    case 'alertSeen': return { ...s, alerts: s.alerts.map((x) => (x.id === a.id ? { ...x, status: 'reported' } : x)), audit: log(s, 'marked alert reported', a.id) };
    case 'teleUpdate':
      return { ...s, telemed: s.telemed.map((t) => (t.id === a.id ? { ...t, ...a.patch } : t)) };
    case 'teleEnd':
      return { ...s, telemed: s.telemed.map((t) => (t.id === a.id ? { ...t, status: 'ended', endedAt: Date.now() } : t)), audit: log(s, 'ended telemedicine visit', a.id) };
    default: return s;
  }
}

const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const fromOtherTab = useRef(false); // a state that came from another tab is not written back
  useEffect(() => {
    if (fromOtherTab.current) { fromOtherTab.current = false; return; }
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
  }, [state]);
  useEffect(() => {
    const onStorage = (e) => { if (e.key === KEY && e.newValue) { try { fromOtherTab.current = true; dispatch({ type: 'sync', state: JSON.parse(e.newValue) }); } catch { /* ignore */ } } };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Phase 2 (lib/production.js + lib/firestoreSync.js): in production mode
  // the signed-in staff profile is used, local
  // changes mirror up to Firestore, and other devices' changes merge in.
  const [prod, setProd] = useState(null);
  const productionMode = isProductionMode();
  const stateRef = useRef(state);
  stateRef.current = state;
  const fromCloud = useRef(false);
  useEffect(() => (productionMode ? watchProdAuth((p) => setProd(p)) : undefined), [productionMode]);
  useEffect(() => {
    if (!prod) return undefined;
    return subscribeClinicState(prod.facilityId, (remote) => {
      fromCloud.current = true;
      dispatch({ type: 'sync', state: { ...stateRef.current, ...remote } });
    });
  }, [prod]);
  useEffect(() => {
    if (!prod) return;
    if (fromCloud.current) { fromCloud.current = false; return; }
    pushClinicState(prod.facilityId, state);
  }, [state, prod]);

  const user = useMemo(() => prod?.user || STAFF.find((u) => u.uid === state.userId) || STAFF[0], [state.userId, prod]);
  const value = useMemo(() => ({ state, dispatch, user, staff: STAFF, facility: { ...FACILITY, name: state.facilityName || FACILITY.name }, prod, setProd, productionMode }), [state, user, prod, productionMode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
export const usePatient = (id) => useStore().state.patients.find((p) => p.id === id);
