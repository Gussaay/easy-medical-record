// useCall.js: a one-to-one WebRTC call over the telemedicine channel.
//
// The clinician rings, the parent accepts (that is when their browser asks
// for the camera or microphone), then the clinician sends the offer. Audio
// and video go peer to peer and are never recorded. Production adds a TURN
// server so calls connect through strict mobile networks.

import { useCallback, useEffect, useRef, useState } from 'react';

import { ICE_SERVERS } from './ice.js';

const ICE = ICE_SERVERS;

export function mediaError(e) {
  const n = e?.name || '';
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'Camera or microphone access was refused. Allow it in the browser, or continue by text.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No camera or microphone was found on this device. Continue by text, or join from a phone.';
  if (!navigator.mediaDevices?.getUserMedia) return 'This browser cannot make calls here. Continue by text, or open the link in Chrome or Safari.';
  return 'The call could not start. Continue by text, or try again.';
}

/** state: idle | ringing (incoming) | calling | connecting | live | ended | error */
export function useCall(channelRef, role) {
  const [state, setState] = useState('idle');
  const [mode, setMode] = useState(null);
  const [error, setError] = useState('');
  const [local, setLocal] = useState(null);
  const [remote, setRemote] = useState(null);
  const [startedAt, setStartedAt] = useState(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const pc = useRef(null), stream = useRef(null), pendingIce = useRef([]), modeRef = useRef(null);

  const cleanup = useCallback(() => {
    pc.current?.close(); pc.current = null;
    stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null;
    pendingIce.current = [];
    setLocal(null); setRemote(null); setMuted(false); setCameraOff(false);
  }, []);

  const getMedia = async (m) => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: m === 'video' ? { facingMode: 'user', width: { ideal: 1280 } } : false });
    stream.current = s; setLocal(s); return s;
  };

  const makePeer = (s) => {
    const p = new RTCPeerConnection({ iceServers: ICE });
    s.getTracks().forEach((t) => p.addTrack(t, s));
    p.onicecandidate = (e) => e.candidate && channelRef.current?.send('ice', e.candidate.toJSON());
    p.ontrack = (e) => setRemote(e.streams[0]);
    p.onconnectionstatechange = () => {
      if (p.connectionState === 'connected') { setState('live'); setStartedAt(Date.now()); }
      if (p.connectionState === 'failed') { setError('الاتصال وقع — الشبكة حاجبة المكالمة. جرّب تاني، أو مكالمة صوت، أو كمّل كتابة.'); setState('error'); }
      if (p.connectionState === 'disconnected') { setTimeout(() => { if (pc.current === p && p.connectionState === 'disconnected') p.restartIce?.(); }, 3000); }
    };
    pc.current = p; return p;
  };

  const flushIce = async () => { for (const c of pendingIce.current.splice(0)) await pc.current?.addIceCandidate(c).catch(() => {}); };

  // Clinician: ring the parent.
  const ringTimer = useRef(null);
  const stopRinging = () => { clearInterval(ringTimer.current); ringTimer.current = null; };
  const ring = useCallback((m) => {
    modeRef.current = m; setMode(m); setError(''); setState('calling');
    // Repeat the ring: the guardian may open the link seconds later, and a
    // single QoS0 message can be missed. Stop on ready/declined/hangup.
    let tries = 0;
    const sendRing = () => { channelRef.current?.send('ring', { mode: m }); tries += 1;
      if (tries >= 15) { stopRinging(); setError('مفيش رد — ولي الأمر ما فتحش الرابط أو ما ردش. جرّب تاني أو ابعت رسالة.'); setState('error'); } };
    sendRing(); stopRinging(); ringTimer.current = setInterval(sendRing, 3000);
  }, [channelRef]);
  const decline = useCallback(() => { channelRef.current?.send('declined', { reason: 'declined' }); setState('ended'); }, [channelRef]);

  // Parent: accept the ring.
  const accept = useCallback(async () => {
    try { setState('connecting'); await getMedia(modeRef.current); channelRef.current?.send('ready'); }
    catch (e) { setError(mediaError(e)); setState('error'); channelRef.current?.send('declined', { reason: e?.name }); }
  }, [channelRef]); // eslint-disable-line react-hooks/exhaustive-deps

  const hangup = useCallback((tell = true) => { stopRinging(); if (tell) channelRef.current?.send('hangup'); cleanup(); setState('ended'); }, [channelRef, cleanup]);

  const toggleMute = () => { const a = stream.current?.getAudioTracks()[0]; if (a) { a.enabled = !a.enabled; setMuted(!a.enabled); } };
  const toggleCamera = () => { const v = stream.current?.getVideoTracks()[0]; if (v) { v.enabled = !v.enabled; setCameraOff(!v.enabled); } };

  // Messages from the other side.
  const onSignal = useCallback(async (msg) => {
    const { type, data } = msg;
    try {
      if (type === 'ring' && role === 'patient') { modeRef.current = data.mode; setMode(data.mode); setError(''); setState('ringing'); }
      if (type === 'ready' && role === 'clinician') { stopRinging();
        setState('connecting');
        const s = stream.current || await getMedia(modeRef.current);
        const p = makePeer(s);
        const offer = await p.createOffer();
        await p.setLocalDescription(offer);
        channelRef.current?.send('offer', { sdp: offer.sdp, type: offer.type });
      }
      if (type === 'offer' && role === 'patient') {
        const p = makePeer(stream.current);
        await p.setRemoteDescription(data);
        await flushIce();
        const answer = await p.createAnswer();
        await p.setLocalDescription(answer);
        channelRef.current?.send('answer', { sdp: answer.sdp, type: answer.type });
      }
      if (type === 'answer' && role === 'clinician') { await pc.current?.setRemoteDescription(data); await flushIce(); }
      if (type === 'ice') {
        if (pc.current?.remoteDescription) await pc.current.addIceCandidate(data).catch(() => {});
        else pendingIce.current.push(data);
      }
      if (type === 'declined' && role === 'clinician') { stopRinging(); cleanup(); setError('The parent could not turn on the camera or microphone. Continue by text, or try a voice call.'); setState('error'); }
      if (type === 'hangup') { stopRinging(); cleanup(); setState('ended'); }
    } catch (e) {
      setError(mediaError(e)); setState('error');
    }
  }, [role, channelRef, cleanup]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => cleanup(), [cleanup]);

  return { state, mode, error, local, remote, startedAt, muted, cameraOff, ring, accept, decline, hangup, toggleMute, toggleCamera, onSignal };
}

/** Live captions from this device's microphone, where the browser offers it. */
export function useCaptions(lang) {
  const [on, setOn] = useState(false);
  const [lines, setLines] = useState([]);
  const [interim, setInterim] = useState('');
  const rec = useRef(null);
  const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const start = () => {
    if (!SR) return;
    const r = new SR();
    r.lang = lang === 'ar' ? 'ar-SD' : 'en-GB'; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      let tmp = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim();
        if (e.results[i].isFinal) { if (t) setLines((l) => [...l, { id: `${Date.now()}${i}`, text: t, at: Date.now() }]); } else tmp += t + ' ';
      }
      setInterim(tmp);
    };
    r.onend = () => { if (rec.current === r) r.start(); };
    try { r.start(); rec.current = r; setOn(true); } catch { setOn(false); }
  };
  const stop = () => { const r = rec.current; rec.current = null; r?.stop(); setOn(false); setInterim(''); };
  useEffect(() => () => { const r = rec.current; rec.current = null; r?.stop(); }, []);
  return { supported: Boolean(SR), on, lines, interim, start, stop };
}
