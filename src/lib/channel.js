// channel.js
//
// The signalling and messaging line between the clinician and the parent.
// The demo uses BroadcastChannel, which joins two tabs of the same browser,
// and falls back to an in-page bus where that is unavailable. Phase 2 swaps
// in a Firestore transport (telemed/{session}/events, readable only by the
// two parties), with the same open/send/close shape, so nothing else changes.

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
