// telemed.js
//
// Telemedicine visits. A clinician makes a visit link for one patient; the
// link holds a random token, expires, and opens a join page where the parent
// gives consent, answers a short intake and joins by text, voice or video.
// What the parent types reaches the clinician's screen as they type, and the
// clinician moves it into the visit form with one tap. Nothing is recorded:
// the call's audio and video are never stored, only the chat and the signed
// visit.

export const MODES = ['text', 'voice', 'video'];
export const LINK_HOURS = 24;

/** A URL-safe random token, 128 bits. */
export function newToken(bytes = 16) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createSession({ patientId, clinician, mode = 'video', now = Date.now(), hours = LINK_HOURS }) {
  if (!MODES.includes(mode)) throw new Error(`Unknown mode: ${mode}`);
  return { id: `tm${now.toString(36)}`, token: newToken(), patientId, clinician, mode, createdAt: now, expiresAt: now + hours * 36e5, status: 'waiting', messages: [], intake: {} };
}

/** Why a link cannot be used, or null if it can. */
export function linkProblem(session, now = Date.now()) {
  if (!session) return 'This link is not valid. Ask the clinic for a new one.';
  if (session.status === 'ended') return 'This visit has ended. Ask the clinic to book a new one if you need it.';
  if (now > session.expiresAt) return 'This link has expired. Ask the clinic for a new one.';
  return null;
}

export const joinUrl = (session, origin) => `${origin}#/join/${session.token}`;

// The intake the parent fills before and during the call, and the visit
// template field each answer feeds. Only pediatric fields for now; a new
// specialty brings its own intake with its template.
export const INTAKE = [
  { id: 'main_complaint', type: 'longtext', en: 'What is the problem today?', ar: 'ما المشكلة اليوم؟' },
  { id: 'symptoms', type: 'multi', en: 'Which of these does your child have?', ar: 'أي من هذه الأعراض لدى طفلك؟', options: ['cough', 'diarrhoea', 'fever', 'ear'] },
  { id: 'fever_days', type: 'number', en: 'Fever for how many days?', ar: 'كم يوماً استمرت الحمى؟', unit: 'days', showIf: ['symptoms', 'fever'] },
  { id: 'cough_days', type: 'number', en: 'Cough for how many days?', ar: 'كم يوماً استمر السعال؟', unit: 'days', showIf: ['symptoms', 'cough'] },
  { id: 'diarrhoea_days', type: 'number', en: 'Diarrhoea for how many days?', ar: 'كم يوماً استمر الإسهال؟', unit: 'days', showIf: ['symptoms', 'diarrhoea'] },
  { id: 'danger_signs', type: 'multi', en: 'Is your child doing any of these?', ar: 'هل يعاني طفلك من أي مما يلي؟', options: ['cannot_drink', 'vomits_all', 'convulsions', 'lethargic'] },
  { id: 'temp', type: 'number', en: 'Temperature, if you measured it', ar: 'درجة الحرارة إن قستها', unit: '°C', step: 0.1 },
  { id: 'weight', type: 'number', en: 'Weight, if you know it', ar: 'الوزن إن كنت تعرفه', unit: 'kg', step: 0.1 },
];

export const intakeVisible = (q, answers) => !q.showIf || (answers[q.showIf[0]] || []).includes(q.showIf[1]);

/**
 * Answers the parent gave that differ from what the visit form holds now.
 * The clinician sees these as "new from the parent" and accepts them.
 */
export function pendingCapture(answers, visitValues) {
  const out = {};
  for (const q of INTAKE) {
    const a = answers[q.id];
    if (a === undefined || a === '' || (Array.isArray(a) && !a.length)) continue;
    if (JSON.stringify(a) !== JSON.stringify(visitValues[q.id])) out[q.id] = a;
  }
  return out;
}

/** Merge accepted answers into the visit. Lists are joined, never dropped. */
export function applyCapture(visitValues, captured) {
  const next = { ...visitValues };
  for (const [k, v] of Object.entries(captured)) {
    next[k] = Array.isArray(v) ? [...new Set([...(Array.isArray(next[k]) ? next[k] : []), ...v])] : typeof v === 'number' ? String(v) : v;
  }
  return next;
}

/** Add a chat line, or a caption, to a text field of the visit. */
export function appendTo(visitValues, field, text) {
  const cur = (visitValues[field] || '').trim();
  return { ...visitValues, [field]: cur ? `${cur}\n${text}` : text };
}

/** Danger signs the parent reported: the clinician is alerted at once. */
export const reportedDanger = (answers) => (answers.danger_signs || []).length > 0;
