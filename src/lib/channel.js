// channel.js
//
// The signalling and messaging line between the clinician and the parent.
// openChannel (below) is the demo line: BroadcastChannel, which joins two
// tabs of the same browser, with an in-page bus where that is unavailable.
// openVisitChannel is the real line: it rides Firestore
// (firestoreChannel.js) so the parent joins from any phone, and falls back
// to the demo line when Firestore cannot be reached (rules not deployed
// yet, database not created, offline) — the visit still works in one
// browser, and the caller is told through onFallback. Set localStorage
// 'emr-tm-transport' to 'local' to force the demo line.

import { openInternetChannel } from './firestoreChannel.js';

export function openVisitChannel(name, onMessage, { onFallback } = {}) {
  try {
    if (localStorage.getItem('emr-tm-transport') === 'local') return openChannel(name, onMessage);
  } catch { /* not in a browser */ }
  const startedAt = Date.now();
  let delivered = 0;
  let local = null;
  const internet = openInternetChannel(name, (m) => { delivered += 1; onMessage(m); }, {
    onError: () => {
      // Fall back only while the line is still young and silent: a failure
      // at connect time means Firestore is not set up for this project.
      if (local || delivered > 0 || Date.now() - startedAt > 8000) return;
      internet.close();
      local = openChannel(name, onMessage);
      onFallback?.();
    },
  });
  return {
    get id() { return (local || internet).id; },
    send(type, data) { (local || internet).send(type, data); },
    close() { internet.close(); local?.close(); },
  };
}

const local = new Map(); // in-page fallback: name -> Set of listeners

export function openChannel(name, onMessage) {
  const me = Math.random().toString(36).slice(2);
  let bc = null;
  try { bc = new BroadcastChannel(`emr-tm-${name}`); } catch { bc = null; }
  const seen = new Set(); // one message can arrive by both routes in one page
  const listener = (msg) => {
    if (!msg || msg.from === me) return;
    const k = `${msg.from}:${msg.n}`;
    if (seen.has(k)) return;
    seen.add(k);
    onMessage(msg);
  };
  let n = 0;
  if (bc) bc.onmessage = (e) => listener(e.data);
  if (!local.has(name)) local.set(name, new Set());
  local.get(name).add(listener);
  return {
    id: me,
    send(type, data = {}) {
      const msg = { type, data, from: me, at: Date.now(), n: n++ };
      try { bc?.postMessage(msg); } catch { /* closed */ }
      for (const l of local.get(name) || []) if (l !== listener) l(msg);
    },
    close() { try { bc?.close(); } catch { /* already */ } local.get(name)?.delete(listener); },
  };
}
