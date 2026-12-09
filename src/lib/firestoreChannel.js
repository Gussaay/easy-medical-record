// firestoreChannel.js: the telemedicine line over the internet.
//
// The demo channel (channel.js) joins two tabs of one browser. This one
// carries the same messages — presence, intake, chat and the WebRTC
// signalling for the call — through Firestore, so the parent joins from
// their own phone anywhere:
//
//   telemed/{sessionId}            the visit's public card: token, patient
//                                  first name, clinician, mode, expiry.
//   telemed/{sessionId}/events     one document per message.
//
// Both sides sign in anonymously (Firebase Auth) purely so the security
// rules can require *some* identity; the 128-bit token in the link is the
// real key, and the rules (firestore.rules) keep everything behind auth.
// Only messages sent after a side connects are delivered to it — the chat
// history itself lives in the clinician's record, as before.

import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, addDoc, query, where, orderBy, limit, getDocs, onSnapshot } from 'firebase/firestore';
import { app } from '../firebase.js';

let db = null;
let authReady = null;

/** Anonymous sign-in, once. Resolves true when an identity is held. */
export function ensureAnon() {
  if (!authReady) {
    authReady = (async () => {
      const auth = getAuth(app);
      if (!auth.currentUser) await signInAnonymously(auth);
      return true;
    })().catch(() => false);
  }
  return authReady;
}

const firestore = () => (db ||= getFirestore(app));

/** Publish (or refresh) the visit's card so a link opened on any device finds it. */
export async function publishSession(session, patient) {
  if (!session || !(await ensureAnon())) return false;
  try {
    await setDoc(doc(firestore(), 'telemed', session.id), {
      token: session.token,
      patientId: session.patientId,
      patientName: patient?.name || '',
      guardianName: patient?.guardian || '',
      clinician: session.clinician,
      mode: session.mode,
      status: session.status,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    }, { merge: true });
    return true;
  } catch { return false; }
}

/** The visit a join link points at, or null. */
export async function findSessionByToken(token) {
  if (!token || !(await ensureAnon())) return null;
  try {
    const q = query(collection(firestore(), 'telemed'), where('token', '==', token), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, messages: [], intake: {}, ...d.data() };
  } catch { return null; }
}

const jsonSafe = (v) => JSON.parse(JSON.stringify(v ?? {}));

/**
 * Same shape as channel.js's openChannel: { id, send(type, data), close() }.
 * `onError` fires if the line cannot be held (rules not deployed, database
 * missing, offline at connect time) so the caller can fall back.
 */
export function openInternetChannel(name, onMessage, { onError } = {}) {
  const me = Math.random().toString(36).slice(2);
  const seen = new Set();
  const since = Date.now() - 5000; // a ring sent just before we listened still lands
  let n = 0;
  let unsub = null;
  let closed = false;

  ensureAnon().then((ok) => {
    if (closed) return;
    if (!ok) { onError?.(new Error('no identity')); return; }
    try {
      const events = collection(firestore(), 'telemed', name, 'events');
      unsub = onSnapshot(query(events, orderBy('at', 'asc')), (snap) => {
        for (const change of snap.docChanges()) {
          if (change.type !== 'added') continue;
          const msg = change.doc.data();
          if (!msg || msg.from === me || msg.at < since) continue;
          const k = `${msg.from}:${msg.n}`;
          if (seen.has(k)) continue;
          seen.add(k);
          onMessage(msg);
        }
      }, (e) => { if (!closed) onError?.(e); });
    } catch (e) { onError?.(e); }
  });

  return {
    id: me,
    send(type, data = {}) {
      const msg = { type, data: jsonSafe(data), from: me, at: Date.now(), n: n++ };
      ensureAnon().then((ok) => {
        if (!ok || closed) return;
        addDoc(collection(firestore(), 'telemed', name, 'events'), msg).catch(() => {});
      });
    },
    close() { closed = true; try { unsub?.(); } catch { /* already closed */ } },
  };
}
