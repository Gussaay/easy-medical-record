// connectSync.js — secure-contact threads in Firestore (cross-device truth).
//
// Local-first: Connect/Talk keep working from localStorage instantly; every
// thread change is also written to connectThreads/{threadId}.{token} and
// remote changes merge in newer-wins by lastMessageAt/updatedAt. The doc id
// embeds the invite token, so a guardian can only reach the one thread whose
// link they hold; clinic staff list threads by clinicId (rules check clinic
// membership). Photos stay capped data-URLs inside messages (existing cap);
// large media belongs in Storage later — stated honestly in the UI report.
import { collection, doc, setDoc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import { ensureAnon } from './firestoreChannel.js';
import { normalizeThread } from './connect.js';

export const threadDocId = (t) => `${t.id}.${t.token}`;
const stamp = (t) => Date.parse(t.updatedAt || t.lastMessageAt || t.createdAt || 0) || 0;

/** Merge two thread lists newer-wins per thread; union of messages by id. */
export function mergeThreads(local = [], remote = []) {
  const byId = new Map(local.map((t) => [t.id, t]));
  for (const r of remote) {
    const l = byId.get(r.id);
    if (!l) { byId.set(r.id, normalizeThread(r)); continue; }
    const base = stamp(r) >= stamp(l) ? r : l;
    const other = base === r ? l : r;
    const msgs = new Map([...(other.messages || []), ...(base.messages || [])].map((m) => [m.id, m]));
    byId.set(r.id, normalizeThread({
      ...other, ...base,
      messages: [...msgs.values()].sort((a, b) => String(a.at).localeCompare(String(b.at))),
      audit: base.audit?.length >= (other.audit?.length || 0) ? base.audit : other.audit,
    }));
  }
  return [...byId.values()].sort((a, b) => stamp(b) - stamp(a));
}

const clean = (t) => { const { typing, typingBy, ...rest } = t; return { ...rest, updatedAt: new Date().toISOString() }; };

/** Write one thread up (fire-and-forget; offline cache replays it). */
export async function pushThread(t, clinicId = '') {
  if (!t?.id || !t?.token) return false;
  try {
    await ensureAnon();
    await setDoc(doc(db(), 'connectThreads', threadDocId(t)), { ...clean(t), clinicId: clinicId || t.clinicId || '' }, { merge: true });
    return true;
  } catch { return false; }
}

export async function pushThreads(list, clinicId = '') {
  await Promise.all((list || []).map((t) => pushThread(t, clinicId)));
}

/** Clinic inbox: live threads for this clinic. Returns unsubscribe. */
export function subscribeClinicThreads(clinicId, onThreads, onError) {
  let unsub = () => {};
  ensureAnon().then(() => {
    const q = clinicId
      ? query(collection(db(), 'connectThreads'), where('clinicId', '==', clinicId))
      : collection(db(), 'connectThreads');
    unsub = onSnapshot(q, (snap) => {
      const list = [];
      snap.forEach((d) => list.push(normalizeThread(d.data())));
      onThreads(list);
    }, (e) => onError?.(e));
  }).catch((e) => onError?.(e));
  return () => unsub();
}

/** Guardian side: live single thread from the invite link. */
export function subscribeThread(id, token, onThread, onError) {
  let unsub = () => {};
  ensureAnon().then(() => {
    unsub = onSnapshot(doc(db(), 'connectThreads', `${id}.${token}`), (snap) => {
      if (snap.exists()) onThread(normalizeThread(snap.data()));
    }, (e) => onError?.(e));
  }).catch((e) => onError?.(e));
  return () => unsub();
}
