// connect.js — Wasla-inspired seamless clinic communication, EMR style.
//
// Concept borrowed (ideas only, no Wasla code): nobody reaches the clinic
// without approval, nobody needs the doctor's phone number, contact starts
// from an invite link/QR. Adapted to a medical record: every thread is tied
// to a patient, messages are kept with the record (never disappearing), and
// the line itself reuses the existing free channel (Firestore signalling +
// WebRTC calls in TeleRoom), so there is no per-message cost.

export const CONNECT_KEY = 'emr-connect-threads';
export const CONNECT_SETTINGS_KEY = 'emr-connect-settings';

const rand = (n = 16) => {
  const a = new Uint8Array(n);
  (globalThis.crypto || {}).getRandomValues?.(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('') ||
    Math.random().toString(16).slice(2).padEnd(n * 2, '0');
};

/** A new contact thread. Starts unapproved: the patient cannot message yet. */
export function makeThread({ patientId = '', patientName = '', guardianName = '' } = {}) {
  return {
    id: `talk-${rand(8)}`,
    token: rand(16),
    patientId, patientName, guardianName,
    status: 'pending', // pending | approved | blocked
    createdAt: new Date().toISOString(),
    approvedAt: null,
    messages: [],
  };
}

export const approveThread = (t) => ({ ...t, status: 'approved', approvedAt: new Date().toISOString() });
export const blockThread = (t) => ({ ...t, status: 'blocked' });

/** The approval gate: only an approved thread may carry messages. */
export const canMessage = (t) => !!t && t.status === 'approved';

/** Invite link the guardian opens — no phone number anywhere in it. */
export const inviteUrl = (t, origin = '') =>
  `${origin}${origin ? '/' : ''}#/talk/${t.id}?k=${t.token}`;

export const tokenOk = (t, k) => !!t && !!k && t.token === k;

/** Append a message if the gate allows it; returns the thread unchanged otherwise. */
export function addMessage(t, msg) {
  if (!canMessage(t) || !msg?.text?.trim() && !msg?.image && !msg?.voice) return t;
  const m = { id: `m-${rand(6)}`, at: new Date().toISOString(), ...msg };
  return { ...t, messages: [...(t.messages || []), m] };
}

/** Clinic receiving hours. Outside them, requests wait — with a clear note. */
export function officeOpen(settings, now = new Date()) {
  if (!settings?.enabled) return true;
  const [fh, fm] = (settings.from || '16:00').split(':').map(Number);
  const [th, tm] = (settings.to || '22:00').split(':').map(Number);
  const cur = now.getHours() * 60 + now.getMinutes();
  return cur >= fh * 60 + fm && cur <= th * 60 + tm;
}

export const loadThreads = () => {
  try { return JSON.parse(localStorage.getItem(CONNECT_KEY) || '[]'); } catch { return []; }
};
export const saveThreads = (list) => {
  try { localStorage.setItem(CONNECT_KEY, JSON.stringify(list)); } catch { /* storage full: keep UI alive */ }
};
export const loadSettings = () => {
  try { return JSON.parse(localStorage.getItem(CONNECT_SETTINGS_KEY) || '{"enabled":false,"from":"16:00","to":"22:00"}'); }
  catch { return { enabled: false, from: '16:00', to: '22:00' }; }
};
export const saveSettings = (s) => {
  try { localStorage.setItem(CONNECT_SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
};
