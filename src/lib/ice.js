// ice.js: the servers a WebRTC call uses to find a path between the two
// phones (useCall.js).
//
// STUN (free, Google) tells each side its public address. On strict mobile
// networks that is not enough — carrier NAT blocks the direct path — so a
// TURN server relays the call. The TURN below is the Open Relay Project
// (openrelay.metered.ca), a free public relay run by Metered with published
// credentials meant to be embedded in apps; it is rate-limited and shared,
// so for a busy clinic replace it with your own coturn or a metered TURN
// plan by editing this one list (or setting localStorage 'emr-ice' to a
// JSON array of RTCIceServer objects, which wins over this default).

const FALLBACK = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  {
    urls: [
      'turn:openrelay.metered.ca:80',
      'turn:openrelay.metered.ca:443',
      'turn:openrelay.metered.ca:443?transport=tcp',
    ],
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
];

export const ICE_SERVERS = (() => {
  try {
    const custom = JSON.parse(localStorage.getItem('emr-ice') || 'null');
    if (Array.isArray(custom) && custom.length) return custom;
  } catch { /* not in a browser, or bad JSON: use the default */ }
  return FALLBACK;
})();
