// firestoreSync.js: Phase 2's live bridge (see production.js for the shape).
//
// Sign-in is Firebase Auth email/password. The account's staff/{uid}
// document — created by an administrator in the Firestore console — says
// who they are: name, roles, facilities. From then on the store mirrors
// itself: local changes are written up (debounced, only the slices that
// changed), and changes from other devices arrive by snapshot and are
// merged in through the store's existing 'sync' action.

import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { app } from '../firebase.js';
import { stateToDocs, docsToState, staffToUser } from './production.js';

const db = () => getFirestore(app);
const auth = () => getAuth(app);

async function profileFor(user) {
  if (!user || user.isAnonymous) return null;
  try {
    const snap = await getDoc(doc(db(), 'staff', user.uid));
    const mapped = staffToUser(user.uid, snap.exists() ? snap.data() : null, user.email || '');
    return mapped ? { user: mapped, facilityId: mapped.facilities[0] || 'f1' } : null;
  } catch { return null; }
}

/** Sign in and return { user, facilityId }; throws with a readable reason. */
export async function prodSignIn(email, password) {
  const cred = await signInWithEmailAndPassword(auth(), email, password);
  const profile = await profileFor(cred.user);
  if (!profile) {
    throw new Error('Signed in, but no staff profile exists for this account yet. An administrator creates it in the Firestore console as staff/' + cred.user.uid + ' with name, roles and facilities.');
  }
  return profile;
}

export const prodSignOut = () => signOut(auth());

/** Restore a production session on load. cb({user, facilityId} | null). */
export function watchProdAuth(cb) {
  return onAuthStateChanged(auth(), async (u) => cb(u ? await profileFor(u) : null));
}

// ------------------------------------------------------------- state mirror
const lastSent = new Map(); // slice -> JSON last written or received
let timer = null;
let pending = null;

export function pushClinicState(facilityId, state) {
  pending = { facilityId, state };
  clearTimeout(timer);
  timer = setTimeout(flush, 900);
}

async function flush() {
  if (!pending) return;
  const { facilityId, state } = pending;
  pending = null;
  const docs = stateToDocs(state);
  await Promise.all(Object.entries(docs).map(async ([k, v]) => {
    const json = JSON.stringify(v);
    if (lastSent.get(k) === json) return;
    lastSent.set(k, json);
    try { await setDoc(doc(db(), 'facilities', facilityId, 'state', k), { json, at: Date.now() }); } catch { /* offline: the next change retries */ }
  }));
}

/** Subscribe to the clinic's cloud state. Returns the unsubscribe. */
export function subscribeClinicState(facilityId, onState) {
  return onSnapshot(collection(db(), 'facilities', facilityId, 'state'), (snap) => {
    const docs = {};
    snap.forEach((d) => {
      const data = d.data();
      lastSent.set(d.id, data.json);
      try { docs[d.id] = JSON.parse(data.json); } catch { /* skip a bad doc */ }
    });
    if (Object.keys(docs).length) onState(docsToState(docs));
  }, () => { /* rules not deployed yet, or offline */ });
}
