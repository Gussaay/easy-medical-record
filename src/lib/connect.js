// connect.js — Wasla-inspired seamless clinic communication, EMR style.
//
// Concept borrowed (ideas only, no Wasla code): nobody reaches the clinic
// without approval, nobody needs the doctor's phone number, contact starts
// from an invite link/QR. Adapted to a medical record: every thread is tied
// to a patient, messages are kept with the record (never disappearing), and
// the line itself reuses the existing free channel (Firestore signalling +
// WebRTC calls in TeleRoom), so there is no per-message cost.
//
// Honest privacy wording (Wasla report P0-2): this is approval-gated secure
// contact saved in the patient file, carried over the clinic channel. The
// care team must be able to read and audit the record, so no UI copy may
// claim stronger protection than that.

export const CONNECT_KEY = 'emr-connect-threads';
export const CONNECT_SETTINGS_KEY = 'emr-connect-settings';

/** The one approved privacy line, Arabic-first with an English mirror. */
export const PRIVACY_LINE_AR =
  'تواصل بعد موافقة العيادة فقط، والمحادثة محفوظة في ملف الطفل، وتنتقل عبر قناة العيادة.';
export const PRIVACY_LINE_EN =
  'Contact only after clinic approval; the conversation is saved in the child’s file and carried over the clinic channel.';

export const MESSAGE_STATUSES = ['sending', 'sent', 'delivered', 'read', 'failed'];
/** Deliberately tiny reaction set (report §3.3): warmth, thanks, agreement. */
export const REACTIONS = ['❤️', '👍', '🙏'];

const rand = (n = 16) => {
  const a = new Uint8Array(n);
  (globalThis.crypto || {}).getRandomValues?.(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('') ||
    Math.random().toString(16).slice(2).padEnd(n * 2, '0');
};

const nowIso = () => new Date().toISOString();

/** Append one audit event {type, who, at, detail?}. Audit is part of the record. */
export function auditEvent(t, type, who = 'clinic', detail) {
  if (!t) return t;
  const ev = { type, who: who || 'clinic', at: nowIso(), ...(detail ? { detail } : {}) };
  return { ...t, audit: [...(t.audit || []), ev] };
}

/** Backfill fields on threads saved by older builds; strip transient typing. */
export function normalizeThread(t) {
  if (!t || typeof t !== 'object') return t;
  const { typing, typingBy, ...rest } = t;
  const messages = (rest.messages || []).map((m) => ({
    status: 'sent', replyTo: null, staffName: null, staffRole: null, ...m,
    reactions: m.reactions || {},
  }));
  return {
    requestedAt: null, approvedAt: null, blockedAt: null,
    unreadClinic: 0, unreadGuardian: 0,
    lastMessageAt: messages.length ? messages[messages.length - 1].at : null,
    audit: [],
    ...rest,
    messages,
  };
}

/** A new contact thread. Starts unapproved: the patient cannot message yet. */
export function makeThread({ patientId = '', patientName = '', guardianName = '' } = {}) {
  const at = nowIso();
  return {
    id: `talk-${rand(8)}`,
    token: rand(16),
    patientId, patientName, guardianName,
    status: 'pending', // pending | approved | blocked
    createdAt: at,
    requestedAt: null,
    approvedAt: null,
    blockedAt: null,
    messages: [],
    audit: [{ type: 'invite-created', who: 'clinic', at }],
    unreadClinic: 0,
    unreadGuardian: 0,
    lastMessageAt: null,
  };
}

/** Guardian asked to talk: names + request time, still no messages allowed. */
export function requestThread(t, { guardianName = '', patientName = '' } = {}) {
  if (!t || t.status === 'blocked') return t;
  const next = {
    ...t,
    guardianName: guardianName || t.guardianName,
    patientName: patientName || t.patientName,
    requestedAt: t.requestedAt || nowIso(),
  };
  return t.requestedAt ? next : auditEvent(next, 'request', guardianName || 'guardian');
}

export function approveThread(t, who = 'clinic') {
  if (!t) return t;
  return auditEvent({ ...t, status: 'approved', approvedAt: nowIso(), blockedAt: null }, 'approve', who);
}

export function blockThread(t, who = 'clinic') {
  if (!t) return t;
  return auditEvent({ ...t, status: 'blocked', blockedAt: nowIso() }, 'block', who);
}

/** The approval gate: only an approved thread may carry messages. */
export const canMessage = (t) => !!t && t.status === 'approved';

/** Invite link the guardian opens — no phone number anywhere in it. */
export const inviteUrl = (t, origin = '') =>
  `${origin}${origin ? '/' : ''}#/talk/${t.id}?k=${t.token}`;

export const tokenOk = (t, k) => !!t && !!k && t.token === k;

/**
 * Append a message if the gate allows it; returns the thread unchanged
 * otherwise. Dedupes by id (channel echoes / retries must not double-post).
 * Message shape: {id, at, by:'clinic'|'guardian', text, image?, voice?,
 * status, staffName/staffRole (clinic only), replyTo:{id,text,by}|null,
 * reactions:{emoji:[by]}}. Unread grows on the *other* side.
 */
export function addMessage(t, msg) {
  if (!canMessage(t) || (!msg?.text?.trim() && !msg?.image && !msg?.voice)) return t;
  if (msg.id && (t.messages || []).some((m) => m.id === msg.id)) return t;
  const by = msg.by === 'clinic' ? 'clinic' : 'guardian';
  const m = {
    id: msg.id || `m-${rand(6)}`,
    at: msg.at || nowIso(),
    by,
    text: msg.text || '',
    ...(msg.image ? { image: msg.image } : {}),
    ...(msg.voice ? { voice: true } : {}),
    status: MESSAGE_STATUSES.includes(msg.status) ? msg.status : 'sent',
    staffName: by === 'clinic' ? (msg.staffName || null) : null,
    staffRole: by === 'clinic' ? (msg.staffRole || null) : null,
    replyTo: msg.replyTo
      ? { id: msg.replyTo.id || null, text: msg.replyTo.text || '', by: msg.replyTo.by || null }
      : null,
    reactions: msg.reactions || {},
  };
  const next = {
    ...t,
    messages: [...(t.messages || []), m],
    lastMessageAt: m.at,
    unreadClinic: (t.unreadClinic || 0) + (by === 'guardian' ? 1 : 0),
    unreadGuardian: (t.unreadGuardian || 0) + (by === 'clinic' ? 1 : 0),
  };
  return auditEvent(next, 'message', by === 'clinic' ? (m.staffName || 'clinic') : 'guardian', m.id);
}

const STATUS_RANK = { failed: -1, sending: 0, sent: 1, delivered: 2, read: 3 };

/**
 * Move one message along sending → sent → delivered → read (or failed).
 * Never downgrades a read/delivered message on a late, stale ack; a retry
 * may legitimately go failed → sending.
 */
export function setMessageStatus(t, id, status) {
  if (!t || !MESSAGE_STATUSES.includes(status)) return t;
  let changed = false;
  const messages = (t.messages || []).map((m) => {
    if (m.id !== id || m.status === status) return m;
    const cur = STATUS_RANK[m.status] ?? 1;
    const nxt = STATUS_RANK[status];
    const allowed = status === 'failed' ? cur <= 1 : (cur === -1 ? status === 'sending' : nxt > cur);
    if (!allowed) return m;
    changed = true;
    return { ...m, status };
  });
  return changed ? { ...t, messages } : t;
}

/**
 * One side has seen the thread: zero its unread count and mark the other
 * side's messages read. side: 'clinic' | 'guardian'.
 */
export function markRead(t, side) {
  if (!t) return t;
  const other = side === 'clinic' ? 'guardian' : 'clinic';
  const messages = (t.messages || []).map((m) =>
    m.by === other && m.status !== 'read' && m.status !== 'failed' ? { ...m, status: 'read' } : m);
  return {
    ...t,
    messages,
    unreadClinic: side === 'clinic' ? 0 : (t.unreadClinic || 0),
    unreadGuardian: side === 'guardian' ? 0 : (t.unreadGuardian || 0),
  };
}

/** Toggle one limited reaction. by: 'clinic' | 'guardian'. */
export function addReaction(t, messageId, emoji, by) {
  if (!t || !REACTIONS.includes(emoji) || !['clinic', 'guardian'].includes(by)) return t;
  let changed = false;
  const messages = (t.messages || []).map((m) => {
    if (m.id !== messageId) return m;
    changed = true;
    const reactions = { ...(m.reactions || {}) };
    const list = reactions[emoji] || [];
    reactions[emoji] = list.includes(by) ? list.filter((x) => x !== by) : [...list, by];
    if (!reactions[emoji].length) delete reactions[emoji];
    return { ...m, reactions };
  });
  return changed ? { ...t, messages } : t;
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
  try {
    const list = JSON.parse(localStorage.getItem(CONNECT_KEY) || '[]');
    return Array.isArray(list) ? list.map(normalizeThread) : [];
  } catch { return []; }
};
export const saveThreads = (list) => {
  try {
    // Typing is presence, never record: it must not reach storage.
    const clean = (list || []).map(({ typing, typingBy, ...t }) => t);
    localStorage.setItem(CONNECT_KEY, JSON.stringify(clean));
  } catch { /* storage full: keep UI alive */ }
};
export const loadSettings = () => {
  try { return JSON.parse(localStorage.getItem(CONNECT_SETTINGS_KEY) || '{"enabled":false,"from":"16:00","to":"22:00"}'); }
  catch { return { enabled: false, from: '16:00', to: '22:00' }; }
};
export const saveSettings = (s) => {
  try { localStorage.setItem(CONNECT_SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
};
