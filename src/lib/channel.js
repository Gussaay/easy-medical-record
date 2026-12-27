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

import { openMqttChannel } from './mqttChannel.js';

export function openVisitChannel(name, onMessage, { onFallback } = {}) {
  // Real cross-device line first (MQTT signalling, mqttChannel.js — Firebase
  // Auth is not enabled on the project, so Firestore cannot connect), plus
  // the same-browser BroadcastChannel in parallel; duplicates are dropped.
  const seen = new Set();
  const deliver = (m) => {
    const k = `${m.from}:${m.n}`;
    if (seen.has(k)) return;
    seen.add(k);
    onMessage(m);
  };
  let mqtt = null;
  try {
    mqtt = openMqttChannel(name, deliver, { onError: () => onFallback?.() });
  } catch { onFallback?.(); }
  const localCh = openChannel(name, deliver);
  return {
    get id() { return mqtt?.id || localCh.id; },
    send(type, data) { mqtt?.send(type, data); localCh.send(type, data); },
    close() { mqtt?.close(); localCh.close(); },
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
