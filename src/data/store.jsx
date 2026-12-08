// store.jsx
//
// The data layer the screens talk to. In the demo it is a reducer kept in
// localStorage. Phase 2 swaps the body of each action for a Firestore write
// (with the offline persistent cache, as in the Child Health app), and the
// screens do not change. Every action also appends to an audit list, the way
// the audit Cloud Function will.

import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { PATIENTS, ENCOUNTERS, TICKETS, APPOINTMENTS, STAFF, FACILITY } from '../demo/seed.js';
import { nextStep, effectiveLevel } from '../lib/triage.js';
import { createSession } from '../lib/telemed.js';
import { makeMrn, mergePatients } from '../lib/identity.js';
import { toObservations, notifiableHits } from '../lib/templateEngine.js';
import ped from '../templates/pediatrics.v1.json';

const KEY = 'emr-demo-v2';
const fresh = () => ({ patients: PATIENTS, encounters: ENCOUNTERS, tickets: TICKETS, appointments: APPOINTMENTS, telemed: [], obs: [], alerts: [], audit: [], userId: 'u-doc', lang: 'en' });

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.patients ? { telemed: [], obs: [], alerts: [], ...s } : fresh(); } catch { return fresh(); }
}

const log = (s, what, target) => [{ at: Date.now(), who: s.userId, what, target }, ...s.audit].slice(0, 500);

function reducer(s, a) {
  switch (a.type) {
    case 'sync': return { ...a.state, userId: s.userId, lang: s.lang };
    case 'reset': return { ...fresh(), userId: s.userId, lang: s.lang };
    case 'setUser': return { ...s, userId: a.userId };
    case 'setLang': return { ...s, lang: a.lang };
    case 'viewPatient': return { ...s, audit: log(s, 'viewed record', a.patientId) };
    case 'register': {
      const n = s.patients.length + 300;
      const p = { ...a.patient, id: `p${Date.now()}`, mrn: makeMrn(n), facilityId: FACILITY.id, growth: [], allergies: a.patient.allergies || [], problems: [], vaccines: {}, ids: a.patient.ids || [] };
      return { ...s, patients: [p, ...s.patients], audit: log(s, 'registered patient', p.id), lastCreated: p.id };
    }
    case 'checkIn': {
      const no = `A-${String(s.tickets.length + 6).padStart(3, '0')}`;
      const t = { id: `t${Date.now()}`, no, patientId: a.patientId, step: 'triage', arrivedAt: Date.now(), stepSince: Date.now(), triage: null, reason: a.reason || '' };
      return { ...s, tickets: [...s.tickets, t], audit: log(s, 'checked in', a.patientId) };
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
      return { ...s, patients, tickets, encounters: [e, ...s.encounters], obs: [...s.obs, ...obs], alerts: [...alerts, ...s.alerts], audit };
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
  const user = useMemo(() => STAFF.find((u) => u.uid === state.userId) || STAFF[0], [state.userId]);
  const value = useMemo(() => ({ state, dispatch, user, staff: STAFF, facility: FACILITY }), [state, user]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
export const usePatient = (id) => useStore().state.patients.find((p) => p.id === id);
