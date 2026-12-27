// mqttChannel.js: real cross-device signalling over a public MQTT broker
// (WebSocket, QoS 0), minimal MQTT 3.1.1 client written for this app.
//
// Why: Firebase Auth is not enabled on the easy-medical-records project
// (anonymous sign-in returns CONFIGURATION_NOT_FOUND, verified 2026-12-27),
// so the Firestore line can never connect and calls only worked between
// tabs of one browser. This channel carries the same messages — presence,
// chat, WebRTC offer/answer/ICE — between any two phones today, with no
// account and no console step. When Firebase Auth + rules are enabled,
// channel.js can prefer Firestore again.
//
// Privacy, honestly: the broker sees signalling metadata (that a random
// topic exchanged messages, and the SDP/ICE payloads). The topic name is
// derived from the unguessable thread/session id, chat text rides this
// line as before, and call media itself is WebRTC DTLS-SRTP encrypted
// peer-to-peer (or via TURN relay, which forwards encrypted media).
// This is not end-to-end encrypted chat; the UI must not claim it is.

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const enc = new TextEncoder();
const dec = new TextDecoder();

function varint(n) {
  const out = [];
  do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 0x80; out.push(b); } while (n > 0);
  return out;
}
function packet(type, body) {
  return new Uint8Array([type, ...varint(body.length), ...body]);
}
function utf8(s) {
  const b = enc.encode(s);
  return [Math.floor(b.length / 256), b.length % 256, ...b];
}

/** Same shape as channel.js openChannel: { id, send(type, data), close() } */
export function openMqttChannel(name, onMessage, { onError, onOpen } = {}) {
  const me = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const topic = `emr-easy-medical/${name}`;
  const seen = new Set();
  let n = 0;
  let ws = null;
  let closed = false;
  let connected = false;
  let brokerIdx = 0;
  let pingTimer = null;
  let retryTimer = null;
  const queue = [];

  const deliver = (msg) => {
    if (!msg || msg.from === me) return;
    const k = `${msg.from}:${msg.n}`;
    if (seen.has(k)) return;
    seen.add(k);
    onMessage(msg);
  };

  function publish(msg) {
    const payload = enc.encode(JSON.stringify(msg));
    const body = [...utf8(topic), ...payload];
    ws.send(packet(0x30, body)); // PUBLISH QoS0
  }

  function connect() {
    if (closed) return;
    const url = BROKERS[brokerIdx % BROKERS.length];
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { scheduleRetry(); return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      const clientId = `emr-${me}-${Math.random().toString(36).slice(2, 8)}`;
      // CONNECT: MQTT 3.1.1, clean session, keepalive 50s
      const body = [...utf8('MQTT'), 4, 0x02, 0, 50, ...utf8(clientId)];
      ws.send(packet(0x10, body));
    };
    ws.onmessage = (ev) => {
      const buf = new Uint8Array(ev.data);
      let i = 0;
      while (i < buf.length) {
        const type = buf[i] >> 4;
        let len = 0; let mult = 1; let j = i + 1;
        for (;;) { const b = buf[j++]; len += (b & 0x7f) * mult; mult *= 128; if (!(b & 0x80)) break; }
        const body = buf.slice(j, j + len);
        i = j + len;
        if (type === 2) { // CONNACK
          if (body[1] !== 0) { scheduleRetry(); return; }
          // SUBSCRIBE packet id 1, QoS0
          ws.send(packet(0x82, [0, 1, ...utf8(topic), 0]));
          // connected/queue flush wait for SUBACK below, so a ring sent
          // the instant we connect cannot race our own subscription.
          clearInterval(pingTimer);
          pingTimer = setInterval(() => { try { ws.send(packet(0xc0, [])); } catch { /* reconnect handles */ } }, 40000);
        } else if (type === 9) { // SUBACK: subscription live
          connected = true;
          onOpen?.();
          while (queue.length) publish(queue.shift());
        } else if (type === 3) { // PUBLISH
          const tlen = body[0] * 256 + body[1];
          const payload = body.slice(2 + tlen);
          try { deliver(JSON.parse(dec.decode(payload))); } catch { /* not ours */ }
        }
      }
    };
    ws.onclose = () => { connected = false; clearInterval(pingTimer); scheduleRetry(); };
    ws.onerror = () => { try { ws.close(); } catch { /* already */ } };
  }

  let retries = 0;
  function scheduleRetry() {
    if (closed) return;
    retries += 1;
    if (retries === 3) onError?.(new Error('signalling unreachable'));
    brokerIdx += 1;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, Math.min(1000 * retries, 8000));
  }

  connect();

  return {
    id: me,
    get connected() { return connected; },
    send(type, data = {}) {
      const msg = { type, data, from: me, at: Date.now(), n: n++ };
      if (connected && ws?.readyState === 1) publish(msg);
      else queue.push(msg); // ring/chat sent while connecting still lands
    },
    close() {
      closed = true;
      clearInterval(pingTimer); clearTimeout(retryTimer);
      try { ws?.send(packet(0xe0, [])); ws?.close(); } catch { /* already closed */ }
    },
  };
}
