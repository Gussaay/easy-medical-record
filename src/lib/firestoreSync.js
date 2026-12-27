// firestoreSync.js: the live bridge to Firestore (project easy-medical-records).
//
// Local-first (standing rule): the store saves on-device immediately; this
// layer mirrors slices up debounced and merges other devices' changes in.
// Firestore's persistent cache queues writes offline and replays them, so
// "saved on device" is always true and "synced" follows when online.
//
// Clinic account: email/password. Registering creates clinics/{clinicId}
// (physical or virtual, owner = this user, members=[uid]) and staff/{uid}.
// The clinicId doubles as facilityId for the state mirror
// facilities/{clinicId}/state/{slice}; rules allow only clinic members.

import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { app, db } from '../firebase.js';
import { stateToDocs, docsToState, staffToUser } from './production.js';

const auth = () => getAuth(app);

// ------------------------------------------------------------ sync status
// 'local' (not signed in) | 'pending' (saved on device, uploading) |
// 'synced' | 'offline' (waiting for connection/rules)
let status = 'local';
const listeners = new Set();
export const getSyncStatus = () => status;
export function onSyncStatus(cb) { listeners.add(cb); cb(status); return () => listeners.delete(cb); }
function setStatus(s) { if (s !== status) { status = s; listeners.forEach((cb) => cb(s)); } }
if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => setStatus('offline'));
  window.addEventListener('online', () => { if (status === 'offline') setStatus('pending'); });
}

async function profileFor(user) {
  if (!user || user.isAnonymous) return null;
  try {
    const snap = await getDoc(doc(db(), 'staff', user.uid));
    const mapped = staffToUser(user.uid, snap.exists() ? snap.data() : null, user.email || '');
    return mapped ? { user: mapped, facilityId: mapped.facilities[0] || '' } : null;
  } catch { return null; }
}

/** Sign in; returns { user, facilityId }. */
export async function prodSignIn(email, password) {
  const cred = await signInWithEmailAndPassword(auth(), email, password);
  const profile = await profileFor(cred.user);
  if (!profile || !profile.facilityId) {
    throw new Error('تم تسجيل الدخول، لكن لا يوجد حساب عيادة مرتبط بعد. أنشئ حساب عيادة جديداً من تبويب «عيادة جديدة».');
  }
  setStatus('pending');
  return profile;
}

/** Create a clinic account: Auth user + clinics doc + staff profile. */
export async function registerClinic({ email, password, doctorName, clinicName, clinicType }) {
  const cred = await createUserWithEmailAndPassword(auth(), email, password);
  const uid = cred.user.uid;
  const clinicId = `clinic-${uid.slice(0, 12)}`;
  const type = clinicType === 'virtual' ? 'virtual' : 'physical';
  await setDoc(doc(db(), 'clinics', clinicId), {
    name: clinicName || 'عيادتي', type, ownerUid: uid, members: [uid],
    address: '', phone: '', hours: '', createdAt: Date.now(),
  });
  await setDoc(doc(db(), 'staff', uid), {
    name: doctorName || email, roles: ['clinic_lead', 'clinician', 'receptionist', 'facility_admin'],
    facilities: [clinicId],
  });
  setStatus('pending');
  return { user: { uid, name: doctorName || email, roles: ['clinic_lead', 'clinician'], facilities: [clinicId] }, facilityId: clinicId, clinic: { id: clinicId, name: clinicName, type } };
}

export const prodSignOut = async () => { setStatus('local'); return signOut(auth()); };

export function watchProdAuth(cb) {
  return onAuthStateChanged(auth(), async (u) => {
    const p = u ? await profileFor(u) : null;
    if (p?.facilityId) setStatus('pending'); else if (!u) setStatus('local');
    cb(p?.facilityId ? p : null);
  });
}

// ------------------------------------------------------------- state mirror
const lastSent = new Map();
let timer = null;
let pending = null;

export function pushClinicState(facilityId, state) {
  if (!facilityId) return;
  pending = { facilityId, state };
  setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'pending');
  clearTimeout(timer);
  timer = setTimeout(flush, 900);
}

async function flush() {
  if (!pending) return;
  const { facilityId, state } = pending;
  pending = null;
  const docs = stateToDocs(state);
  let failed = false;
  await Promise.all(Object.entries(docs).map(async ([k, v]) => {
    const json = JSON.stringify(v);
    if (lastSent.get(k) === json) return;
    try {
      await setDoc(doc(db(), 'facilities', facilityId, 'state', k), { json, at: Date.now() });
      lastSent.set(k, json);
    } catch { failed = true; /* offline cache holds it; status says so */ }
  }));
  setStatus(failed ? 'offline' : 'synced');
}

export function subscribeClinicState(facilityId, onState) {
  if (!facilityId) return () => {};
  return onSnapshot(collection(db(), 'facilities', facilityId, 'state'), (snap) => {
    const docs = {};
    snap.forEach((d) => {
      const data = d.data();
      lastSent.set(d.id, data.json);
      try { docs[d.id] = JSON.parse(data.json); } catch { /* skip bad doc */ }
    });
    if (!snap.metadata.hasPendingWrites) setStatus('synced');
    if (Object.keys(docs).length) onState(docsToState(docs));
  }, () => setStatus('offline'));
}
