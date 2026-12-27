import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { openVisitChannel } from '../lib/channel.js';
import { useCall } from '../lib/useCall.js';
import { CallOverlay } from '../components/CallStage.jsx';
import { pushThread, pushThreads, subscribeClinicThreads, mergeThreads } from '../lib/connectSync.js';
import { useStore } from '../data/store.jsx';
import {
  makeThread, approveThread, blockThread, canMessage, addMessage, inviteUrl,
  officeOpen, loadThreads, saveThreads, loadSettings, saveSettings,
  requestThread, markRead, setMessageStatus, addReaction, auditEvent,
  REACTIONS, PRIVACY_LINE_AR,
} from '../lib/connect.js';

// «تواصل آمن» — Wasla-inspired clinic inbox (concept only, original code):
// the guardian reaches the clinic by invite link/QR, never sees the
// doctor's phone number, and cannot message before the clinic approves.
// Messages ride the existing free channel (Firestore + WebRTC in TeleRoom)
// and are kept with the patient file — in a medical record nothing
// disappears. Honest wording only: approval-gated, saved in the file,
// carried over the clinic channel (see PRIVACY_LINE_AR in connect.js).

export const L = {
  ar: {
    emergency: 'ليست قناة طوارئ — عند الخطر توجّه لأقرب طوارئ فوراً.',
    saved: 'المحادثة محفوظة في ملف الطفل',
    typing: 'بيكتب…',
    placeholder: 'اكتب رسالة…',
    send: 'إرسال', mic: 'فويس', listening: 'بيسمع…', photo: 'صورة',
    reply: 'رد', replyingTo: 'رد على', cancel: 'إلغاء',
    empty: 'لا رسائل بعد. ابدأ المحادثة.',
    waiting: 'بانتظار موافقة العيادة — لا يمكن إرسال رسائل قبل الموافقة.',
    failed: 'ما وصلتش — اضغط للإعادة', sending: 'بيتبعت…',
    sent: 'اتبعثت', delivered: 'وصلت', read: 'اتقرت',
    voiceNote: 'فويس محوّل لنص على الجهاز',
    clinic: 'العيادة', guardian: 'ولي الأمر', actions: 'إجراءات الرسالة',
    noVoice: 'المتصفح ده ما بيدعم تحويل الصوت لنص. جرّب كروم.',
  },
  en: {
    emergency: 'Not an emergency channel — in danger, go to the nearest emergency department now.',
    saved: 'This conversation is saved in the child’s file',
    typing: 'typing…',
    placeholder: 'Write a message…',
    send: 'Send', mic: 'Voice', listening: 'Listening…', photo: 'Photo',
    reply: 'Reply', replyingTo: 'Replying to', cancel: 'Cancel',
    empty: 'No messages yet. Start the conversation.',
    waiting: 'Waiting for clinic approval — messages cannot be sent before approval.',
    failed: 'Not delivered — tap to retry', sending: 'Sending…',
    sent: 'Sent', delivered: 'Delivered', read: 'Read',
    voiceNote: 'Voice converted to text on this device',
    clinic: 'Clinic', guardian: 'Guardian', actions: 'Message actions',
    noVoice: 'This browser does not support voice-to-text. Try Chrome.',
  },
};

const initials = (name) => (name || '؟').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('') || '؟';
const fmtTime = (at, lang = 'ar') => {
  if (!at) return '';
  const d = new Date(at);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString(lang === 'en' ? 'en-GB' : 'ar-EG', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short' });
};
const dayLabel = (at, lang) => {
  const d = new Date(at);
  const today = new Date(); const yest = new Date(Date.now() - 864e5);
  if (d.toDateString() === today.toDateString()) return lang === 'en' ? 'Today' : 'اليوم';
  if (d.toDateString() === yest.toDateString()) return lang === 'en' ? 'Yesterday' : 'أمس';
  return d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
};
const newMsgId = () => `m-${Math.random().toString(16).slice(2, 10)}${Date.now().toString(16)}`;

export function Avatar({ name, size = 48 }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#2457F5] to-[#7aa2ff] font-bold text-white">
      {initials(name)}
    </span>
  );
}

export function StatusChip({ status, lang = 'ar' }) {
  const map = {
    approved: ['badge-green', lang === 'en' ? 'Approved' : 'معتمد'],
    blocked: ['badge-red', lang === 'en' ? 'Blocked' : 'محظور'],
    pending: ['badge-amber', lang === 'en' ? 'Waiting for approval' : 'بانتظار الموافقة'],
  };
  const [cls, label] = map[status] || map.pending;
  return <span className={cls}><span aria-hidden="true">●</span> {label}</span>;
}

export function EmergencyStrip({ lang = 'ar' }) {
  return <p role="note" className="emergency-strip">⚠ {L[lang].emergency}</p>;
}

function Ticks({ m, lang }) {
  const t = L[lang];
  if (m.status === 'failed') return <span className="font-semibold text-triage-emergency">! {t.failed}</span>;
  if (m.status === 'sending') return <span aria-label={t.sending}>◷</span>;
  if (m.status === 'read') return <span className="font-bold text-triage-routine" aria-label={t.read}>✓✓</span>;
  if (m.status === 'delivered') return <span aria-label={t.delivered}>✓✓</span>;
  return <span aria-label={t.sent}>✓</span>;
}

/**
 * Shared chat for both sides. Props: thread, side ('clinic'|'guardian',
 * `me` kept as alias), onSend(msg), onRetry(msg), onAck(ids) — other side's
 * messages are visible/read, onTyping(), onReact(messageId, emoji),
 * staffName/staffRole (identity stamped on clinic messages), typing (other
 * side is typing), lang ('ar'|'en'), loading.
 */
export function ChatBox({
  thread, side, me, onSend, onRetry, onAck, onTyping, onReact,
  staffName = '', staffRole = '', typing = false, lang = 'ar', loading = false,
}) {
  const who = side || me || 'clinic';
  const t = L[lang] || L.ar;
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [openActions, setOpenActions] = useState(null);
  const end = useRef(null);
  const area = useRef(null);
  const lastTyping = useRef(0);
  const messages = thread.messages || [];

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages.length, typing]);
  // Visible other-side messages are read: tell the parent so it can ack.
  const unreadIds = messages.filter((m) => m.by !== who && m.status !== 'read' && m.status !== 'failed').map((m) => m.id);
  const unreadKey = unreadIds.join(',');
  useEffect(() => {
    if (unreadKey && document.visibilityState === 'visible') onAck?.(unreadKey.split(','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadKey]);
  // Auto-grow the composer to at most ~5 lines.
  useEffect(() => {
    const el = area.current;
    if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 132)}px`; }
  }, [text]);

  const build = (partial) => ({
    id: newMsgId(), at: new Date().toISOString(), by: who, status: 'sending',
    ...(who === 'clinic' ? { staffName: staffName || null, staffRole: staffRole || null } : {}),
    ...(replyTo ? { replyTo: { id: replyTo.id, text: (replyTo.text || '').slice(0, 140), by: replyTo.by } } : {}),
    ...partial,
  });
  const send = (msg) => { onSend?.(msg); setText(''); setReplyTo(null); };
  const submit = () => { if (text.trim()) send(build({ text: text.trim() })); };
  const photo = (file) => {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => send(build({ text: lang === 'en' ? 'Attached photo' : 'صورة مرفقة', image: String(rd.result).slice(0, 900000) }));
    rd.readAsDataURL(file);
  };
  // Voice note -> text on the device itself (Web Speech API), like Wasla.
  const voice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert(t.noVoice); return; }
    const rec = new SR();
    rec.lang = lang === 'en' ? 'en-US' : 'ar-EG'; rec.interimResults = false;
    rec.onresult = (e) => send(build({ text: e.results[0][0].transcript, voice: true }));
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true); rec.start();
  };
  const typed = (v) => {
    setText(v);
    const now = Date.now();
    if (v && now - lastTyping.current > 2000) { lastTyping.current = now; onTyping?.(); }
  };

  if (!canMessage(thread)) {
    return <p className="card p-5 text-sm text-ink-soft">{t.waiting}</p>;
  }
  let lastDay = '';
  return (
    <div className="overflow-hidden rounded-[28px] border border-rule bg-pen-wash shadow-soft">
      <ol className="h-96 overflow-y-auto p-3 space-y-2" aria-live="polite">
        <li className="mx-auto w-fit max-w-[92%] rounded-full bg-paper-sheet px-3 py-1 text-center text-[11.5px] text-ink-soft border border-rule">
          {t.saved} · {lang === 'en' ? 'approval-gated contact over the clinic channel' : PRIVACY_LINE_AR}
        </li>
        {loading && [0, 1, 2].map((i) => <li key={i} className={`skeleton h-12 w-2/3 ${i % 2 ? 'ms-auto' : ''}`} aria-hidden="true" />)}
        {!loading && !messages.length && (
          <li className="py-10 text-center">
            <span className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-paper-sheet text-2xl" aria-hidden="true">💬</span>
            <p className="mt-2 text-sm text-ink-soft">{t.empty}</p>
          </li>
        )}
        {messages.map((m) => {
          const day = new Date(m.at).toDateString();
          const sep = day !== lastDay ? dayLabel(m.at, lang) : null;
          lastDay = day;
          const mine = m.by === who;
          const reactions = Object.entries(m.reactions || {}).filter(([, bys]) => bys.length);
          return (
            <React.Fragment key={m.id}>
              {sep && <li className="py-1 text-center"><span className="rounded-full bg-paper-sheet border border-rule px-3 py-0.5 text-[11.5px] text-ink-soft">{sep}</span></li>}
              <li className={`max-w-[85%] sm:max-w-[72%] ${mine ? 'ms-auto' : ''}`}>
                <div role="button" tabIndex={0} aria-label={t.actions}
                  onClick={() => setOpenActions(openActions === m.id ? null : m.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter') setOpenActions(openActions === m.id ? null : m.id); }}
                  className={`relative inline-block cursor-pointer rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed text-start whitespace-pre-wrap shadow-sm ${mine ? 'bg-[#2457F5] text-white rounded-bl-md' : 'bg-paper-sheet text-ink border border-rule rounded-br-md'}`}>
                  {m.by === 'clinic' && (m.staffName || staffName) && (
                    <span className={`block text-[11.5px] font-semibold ${mine ? 'text-blue-100' : 'text-pen'}`}>
                      {m.staffName || staffName}{m.staffRole ? ` · ${m.staffRole}` : ''}
                    </span>
                  )}
                  {m.replyTo && (
                    <span className={`mb-1.5 block rounded-xl border-s-[3px] px-2.5 py-1 text-[12.5px] ${mine ? 'border-white/70 bg-white/15' : 'border-pen bg-pen-wash'}`}>
                      <span className="block font-semibold">{m.replyTo.by === 'clinic' ? t.clinic : t.guardian}</span>
                      <span className="block truncate opacity-85">{m.replyTo.text}</span>
                    </span>
                  )}
                  {m.voice && <span className="block text-[11px] opacity-75">🎙 {t.voiceNote}</span>}
                  {m.text}
                  {m.image && <img src={m.image} alt={t.photo} className="mt-2 max-h-72 rounded-[14px]" />}
                  <span className={`mt-1 flex items-center gap-1.5 text-[11px] ${mine ? 'text-blue-100' : 'text-ink-faint'}`}>
                    <span className="num">{fmtTime(m.at, lang)}</span>
                    {mine && (m.status === 'failed'
                      ? <button type="button" className="underline font-semibold" onClick={(e) => { e.stopPropagation(); onRetry?.(m); }}><Ticks m={m} lang={lang} /></button>
                      : <Ticks m={m} lang={lang} />)}
                  </span>
                  {reactions.length > 0 && (
                    <span className="absolute -bottom-3 end-2 flex gap-1 rounded-full border border-rule bg-paper-sheet px-1.5 py-0.5 text-[12px] text-ink shadow-sm">
                      {reactions.map(([emoji, bys]) => <span key={emoji}>{emoji}{bys.length > 1 ? ` ${bys.length}` : ''}</span>)}
                    </span>
                  )}
                </div>
                {openActions === m.id && (
                  <div className={`mt-3.5 flex flex-wrap items-center gap-1.5 ${mine ? 'justify-end' : ''}`}>
                    {REACTIONS.map((emoji) => (
                      <button key={emoji} type="button" aria-label={emoji}
                        className={`h-9 w-9 rounded-full border text-base ${(m.reactions?.[emoji] || []).includes(who) ? 'border-pen bg-pen-wash' : 'border-rule bg-paper-sheet'}`}
                        onClick={() => { onReact?.(m.id, emoji); setOpenActions(null); }}>{emoji}</button>
                    ))}
                    <button type="button" className="btn-ghost h-9 px-3 text-sm"
                      onClick={() => { setReplyTo(m); setOpenActions(null); area.current?.focus(); }}>↩ {t.reply}</button>
                  </div>
                )}
              </li>
            </React.Fragment>
          );
        })}
        {typing && <li className="text-[13px] text-ink-soft" aria-live="polite">{t.typing}</li>}
        <li ref={end} />
      </ol>
      {replyTo && (
        <div className="flex items-center gap-2 border-t border-rule bg-paper-sheet px-3 py-2 text-[13px]">
          <span className="min-w-0 flex-1 truncate border-s-[3px] border-pen ps-2">
            <b>{t.replyingTo} {replyTo.by === 'clinic' ? t.clinic : t.guardian}:</b> {replyTo.text}
          </span>
          <button type="button" className="btn-ghost h-8 px-2" onClick={() => setReplyTo(null)}>{t.cancel}</button>
        </div>
      )}
      <div className="flex items-end gap-2 p-3 bg-paper-sheet/80 backdrop-blur">
        <label className="btn-ghost h-11 shrink-0 grid place-items-center cursor-pointer rounded-full border border-rule px-3 text-sm" title={t.photo} aria-label={t.photo}>
          <span aria-hidden="true">＋ {t.photo}</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <textarea ref={area} rows={1} value={text} onChange={(e) => typed(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
          className="min-h-12 flex-1 resize-none rounded-[24px] border border-rule bg-paper-raised px-4 py-3 text-base text-ink outline-none focus:border-pen"
          placeholder={t.placeholder} aria-label={t.placeholder} />
        {text.trim() ? (
          <button type="button" onClick={submit} aria-label={t.send}
            className="h-12 shrink-0 rounded-full bg-[#2457F5] px-5 font-bold text-white shadow">{t.send}</button>
        ) : (
          <button type="button" onClick={voice} aria-label={t.mic}
            className={`h-12 shrink-0 rounded-full border px-4 font-semibold ${listening ? 'border-triage-emergency text-triage-emergency' : 'border-rule bg-paper-sheet text-ink'}`}>
            🎙 {listening ? t.listening : t.mic}
          </button>
        )}
      </div>
    </div>
  );
}

const ROLE_AR = { clinician: 'طبيب', nurse: 'تمريض', receptionist: 'استقبال', clinic_lead: 'مسؤول العيادة', lab_tech: 'مختبر' };

function ApprovalCard({ thread, onApprove, onBlock }) {
  return (
    <section className="card p-5 space-y-3" aria-label="طلب تواصل بانتظار الموافقة">
      <div className="flex items-center gap-3">
        <Avatar name={thread.guardianName || thread.patientName} size={52} />
        <div className="min-w-0">
          <h3 className="font-bold text-[17px] truncate">{thread.guardianName || 'ولي أمر'}</h3>
          <p className="text-sm text-ink-soft">
            ولي أمر {thread.patientName || 'الطفل'}
            {thread.requestedAt && <> · طلب {new Date(thread.requestedAt).toLocaleString('ar-EG')}</>}
          </p>
        </div>
        <span className="ms-auto"><StatusChip status={thread.status} /></span>
      </div>
      <p className="text-sm text-ink-soft">
        لسه ما وصلت أي رسالة — الموافقة تفتح المحادثة والمكالمات لهذا الرابط فقط، والمحادثة محفوظة في ملف الطفل.
      </p>
      <button type="button" className="btn-pen h-12 w-full text-base font-bold" onClick={onApprove}>موافقة على التواصل</button>
      <button type="button" className="h-10 w-full text-sm font-medium text-triage-emergency" onClick={onBlock}>حظر هذا الرابط</button>
      <p className="text-[11.5px] text-ink-faint">الموافقة أو الحظر تتسجل باسمك ووقتها في سجل المحادثة.</p>
    </section>
  );
}

function ThreadRow({ thread, active, onOpen }) {
  const last = (thread.messages || []).at(-1);
  return (
    <button type="button" onClick={onOpen} aria-current={active || undefined}
      className={`w-full text-start rounded-[20px] p-3 border transition-colors ${active ? 'border-pen bg-pen-wash' : 'border-rule bg-paper-sheet hover:bg-paper-raised'}`}>
      <span className="flex items-center gap-2.5">
        <Avatar name={thread.patientName || thread.guardianName} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate font-semibold text-ink">{thread.patientName || 'طفل بدون اسم'}</span>
            <span className="ms-auto shrink-0 text-[11.5px] text-ink-faint num">{fmtTime(thread.lastMessageAt || thread.requestedAt || thread.createdAt)}</span>
          </span>
          <span className="block truncate text-[13px] text-ink-soft">
            {last ? `${last.by === 'clinic' ? 'العيادة: ' : ''}${last.text || 'صورة'}` : (thread.guardianName ? `${thread.guardianName} · لسه مفيش رسائل` : 'دعوة لسه ما اتفتحتش')}
          </span>
          <span className="mt-1 flex items-center gap-2">
            <StatusChip status={thread.status} />
            {thread.guardianName && <span className="truncate text-[11.5px] text-ink-faint">{thread.guardianName}</span>}
            {thread.unreadClinic > 0 && (
              <span className="ms-auto grid h-5 min-w-5 place-items-center rounded-full bg-[#2457F5] px-1 text-[11px] font-bold text-white" aria-label={`${thread.unreadClinic} رسالة غير مقروءة`}>
                {thread.unreadClinic}
              </span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}

export default function Connect() {
  const { user, prod } = useStore();
  const staffName = user?.name || 'العيادة';
  const staffRole = ROLE_AR[user?.roles?.[0]] || user?.roles?.[0] || '';
  const [threads, setThreads] = useState(loadThreads);
  const [activeId, setActiveId] = useState(null);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [qr, setQr] = useState('');
  const [toast, setToast] = useState('');
  const [typingId, setTypingId] = useState(null);
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState(loadSettings);
  const channels = useRef(new Map());
  const callCh = useRef(null);
  const call = useCall(callCh, 'clinician');
  const callRef = useRef(call); callRef.current = call;
  const [callOpen, setCallOpen] = useState(false);
  const typingTimer = useRef(null);
  const toastTimer = useRef(null);

  const active = threads.find((t) => t.id === activeId) || threads[0] || null;
  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  };
  useEffect(() => { const id = setTimeout(() => setReady(true), 300); return () => clearTimeout(id); }, []);

  const patch = (id, fn) => setThreads((list) => {
    const next = list.map((t) => (t.id === id ? fn(t) : t));
    saveThreads(next);
    const changed = next.find((t) => t.id === id);
    if (changed) pushThread(changed, prod?.facilityId || '');
    return next;
  });
  // Firestore truth: live clinic threads merge in; local threads upload once.
  useEffect(() => {
    pushThreads(loadThreads(), prod?.facilityId || '');
    return subscribeClinicThreads(prod?.facilityId || '', (remote) => {
      setThreads((list) => { const next = mergeThreads(list, remote); saveThreads(next); return next; });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prod?.facilityId]);
  const sendOn = (id, type, data) => {
    const ch = channels.current.get(id);
    if (!ch) throw new Error('no channel');
    ch.send(type, data);
  };

  // Listen on every thread, not only the open one, so a new request or
  // message is never missed while the inbox is on screen.
  const threadIds = threads.map((t) => t.id).join(',');
  useEffect(() => {
    const chans = threads.map((t) => {
      const ch = openVisitChannel(t.id, (m) => {
        const d = m.data || {};
        if (m.type === 'connect-request') {
          patch(t.id, (x) => requestThread(x, { guardianName: d.name, patientName: d.child }));
          showToast(`طلب تواصل جديد${d.name ? ` من ${d.name}` : ''}`);
        } else if (m.type === 'connect-chat' && d.by === 'guardian') {
          patch(t.id, (x) => addMessage(x, { ...d, status: 'delivered' }));
          try { ch.send('connect-ack', { id: d.id, status: 'delivered' }); } catch { /* ack is best-effort */ }
        } else if (m.type === 'connect-ack' && d.id) {
          patch(t.id, (x) => setMessageStatus(x, d.id, d.status));
        } else if (m.type === 'connect-read') {
          patch(t.id, (x) => (d.ids || []).reduce((acc, id) => setMessageStatus(acc, id, 'read'), x));
        } else if (m.type === 'connect-typing' && d.by === 'guardian') {
          setTypingId(t.id);
          clearTimeout(typingTimer.current);
          typingTimer.current = setTimeout(() => setTypingId(null), 3500);
        } else if (m.type === 'connect-reaction' && d.messageId) {
          patch(t.id, (x) => addReaction(x, d.messageId, d.emoji, 'guardian'));
        } else if (['ready', 'answer', 'ice', 'declined', 'hangup'].includes(m.type)) {
          callRef.current.onSignal(m);
        }
      }, {});
      channels.current.set(t.id, ch);
      return ch;
    });
    return () => { chans.forEach((c) => c.close()); channels.current.clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadIds]);

  const invite = active ? inviteUrl(active, window.location.origin + window.location.pathname.replace(/\/$/, '')) : '';
  useEffect(() => { if (invite) QRCode.toDataURL(invite, { width: 220 }).then(setQr).catch(() => setQr('')); }, [invite]);

  const create = () => {
    const t = makeThread({ patientName: name.trim() });
    const next = [t, ...threads];
    setThreads(next); saveThreads(next); pushThread(t, prod?.facilityId || ''); setActiveId(t.id); setName('');
    showToast('اتعمل رابط دعوة جديد');
  };

  const deliver = (thread, msg) => {
    try {
      sendOn(thread.id, 'connect-chat', msg);
      patch(thread.id, (x) => setMessageStatus(x, msg.id, 'sent'));
    } catch {
      patch(thread.id, (x) => setMessageStatus(x, msg.id, 'failed'));
      showToast('الرسالة ما وصلتش — اضغط عليها للإعادة');
    }
  };
  const sendStaff = (msg) => {
    if (!active) return;
    patch(active.id, (x) => addMessage(x, msg));
    deliver(active, msg);
  };
  const retry = (msg) => {
    if (!active) return;
    patch(active.id, (x) => setMessageStatus(x, msg.id, 'sending'));
    deliver(active, { ...msg, status: 'sending' });
  };
  const decide = (fn, type, toastMsg) => {
    if (!active) return;
    patch(active.id, (x) => fn(x, staffName));
    try { sendOn(active.id, type, {}); } catch { /* guardian sees it on next open */ }
    showToast(toastMsg);
  };
  const startCall = (kind) => {
    if (!active) return;
    patch(active.id, (x) => auditEvent(x, 'call', staffName, kind));
    callCh.current = { send: (type, data) => sendOn(active.id, type, data) };
    setCallOpen(true);
    call.ring(kind === 'video' ? 'video' : 'voice');
  };
  const ackRead = (ids) => {
    if (!active) return;
    patch(active.id, (x) => markRead(x, 'clinic'));
    try {
      sendOn(active.id, 'connect-read', { ids });
      ids.forEach((id) => sendOn(active.id, 'connect-ack', { id, status: 'read' }));
    } catch { /* best-effort */ }
  };
  const react = (messageId, emoji) => {
    if (!active) return;
    patch(active.id, (x) => addReaction(x, messageId, emoji, 'clinic'));
    try { sendOn(active.id, 'connect-reaction', { messageId, emoji, by: 'clinic' }); } catch { /* best-effort */ }
  };
  const lastTypingSent = useRef(0);
  const typing = () => {
    if (!active || Date.now() - lastTypingSent.current < 2000) return;
    lastTypingSent.current = Date.now();
    try { sendOn(active.id, 'connect-typing', { by: 'clinic' }); } catch { /* presence only */ }
  };

  const copyInvite = async () => {
    try { await navigator.clipboard.writeText(invite); showToast('اتنسخ الرابط'); }
    catch { showToast('ما قدرناش ننسخ — انسخه يدوياً'); }
  };
  const shareInvite = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: 'تواصل آمن مع العيادة', text: `رابط التواصل مع العيادة ل${active.patientName || 'طفلك'}`, url: invite }); }
      catch { /* user cancelled the share sheet */ }
    } else copyInvite();
  };

  const open = officeOpen(settings);
  const q = search.trim();
  const visible = threads.filter((t) => !q
    || [t.patientName, t.guardianName, (t.messages || []).at(-1)?.text].some((s) => (s || '').includes(q)));
  const byRecent = (a, b) => String(b.lastMessageAt || b.requestedAt || b.createdAt).localeCompare(String(a.lastMessageAt || a.requestedAt || a.createdAt));
  const requests = visible.filter((t) => t.status === 'pending' && t.requestedAt).sort(byRecent);
  const rest = visible.filter((t) => !(t.status === 'pending' && t.requestedAt)).sort(byRecent);

  return (
    <main dir="rtl" className="mx-auto max-w-5xl px-4 py-6 space-y-4">
      <header className="rounded-[28px] bg-gradient-to-l from-[#2457F5] to-[#123a9e] p-6 text-white shadow">
        <h1 className="text-2xl font-bold">تواصل آمن مع المرضى</h1>
        <p className="text-sm text-blue-100 mt-1">رابط أو QR بدل رقم الموبايل، ولا رسالة قبل موافقتك. {PRIVACY_LINE_AR}</p>
        <p className="text-xs mt-2">
          <span aria-hidden="true">{open ? '●' : '○'}</span>{' '}
          {open ? 'العيادة تستقبل طلبات التواصل الآن.' : 'خارج ساعات الاستقبال — الطلبات تنتظر.'} ليست قناة طوارئ.
        </p>
      </header>

      <section className="card p-4 flex flex-wrap gap-2 items-end">
        <label className="text-sm flex-1 min-w-48 text-ink">اسم الطفل لدعوة جديدة
          <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: ليّن" />
        </label>
        <button type="button" className="btn-pen h-11 px-4" onClick={create}>إنشاء رابط دعوة</button>
        <label className="text-sm flex items-center gap-2 h-11 text-ink">
          <input type="checkbox" checked={settings.enabled} onChange={(e) => { const s = { ...settings, enabled: e.target.checked }; setSettings(s); saveSettings(s); }} />
          ساعات استقبال
        </label>
        {settings.enabled && (<>
          <input type="time" aria-label="من" className="field h-11 w-28" value={settings.from} onChange={(e) => { const s = { ...settings, from: e.target.value }; setSettings(s); saveSettings(s); }} />
          <input type="time" aria-label="إلى" className="field h-11 w-28" value={settings.to} onChange={(e) => { const s = { ...settings, to: e.target.value }; setSettings(s); saveSettings(s); }} />
        </>)}
      </section>

      <div className="grid md:grid-cols-[300px_1fr] gap-4 items-start">
        <section className="card p-3 space-y-2" aria-label="طلبات ومحادثات">
          <input className="field" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="دوّر باسم الطفل أو ولي الأمر…" aria-label="بحث في المحادثات" />
          {!ready && [0, 1, 2].map((i) => <div key={i} className="skeleton h-[76px]" aria-hidden="true" />)}
          {ready && !threads.length && (
            <div className="py-8 text-center">
              <span className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-pen-wash text-2xl" aria-hidden="true">✉️</span>
              <p className="mt-2 font-semibold text-ink">لا دعوات بعد</p>
              <p className="text-sm text-ink-soft">أنشئ رابطاً وشاركه مع ولي الأمر.</p>
            </div>
          )}
          {ready && threads.length > 0 && !visible.length && <p className="px-1 py-4 text-sm text-ink-soft">مفيش نتائج لـ«{q}».</p>}
          {requests.length > 0 && (
            <>
              <h2 className="flex items-center gap-2 px-1 pt-1 font-bold text-ink">
                طلبات بانتظار الموافقة
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-triage-priority px-1 text-[11px] font-bold text-white">{requests.length}</span>
              </h2>
              {requests.map((t) => <ThreadRow key={t.id} thread={t} active={active?.id === t.id} onOpen={() => setActiveId(t.id)} />)}
            </>
          )}
          {rest.length > 0 && <h2 className="px-1 pt-2 font-bold text-ink">المحادثات والدعوات</h2>}
          {rest.map((t) => <ThreadRow key={t.id} thread={t} active={active?.id === t.id} onOpen={() => setActiveId(t.id)} />)}
          <p className="px-1 pt-2 text-[11.5px] leading-relaxed text-ink-faint">
            ملحوظة صريحة: المحادثات محفوظة على هذا الجهاز حتى تُنشر قواعد Firestore — بعدها تنتقل لملف المريض على الخادم.
          </p>
        </section>

        {active ? (
          <section className="space-y-3 min-w-0">
            <div className="card flex items-center gap-3 p-3.5">
              <Avatar name={active.patientName || active.guardianName} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{active.patientName || 'طفل بدون اسم'}{active.guardianName ? ` · ${active.guardianName}` : ''}</p>
                <p className="truncate text-[12.5px] text-ink-soft">
                  {typingId === active.id ? L.ar.typing : `${active.status === 'approved' ? 'معتمد' : active.status === 'blocked' ? 'محظور' : 'بانتظار الموافقة'} · ${open ? 'العيادة تستقبل الآن' : 'خارج ساعات الاستقبال'}`}
                </p>
              </div>
              <StatusChip status={active.status} />
              {active.status === 'approved' && (<>
                <button type="button" className="btn-ghost h-11 px-3 border border-rule" onClick={() => startCall('audio')} aria-label="مكالمة صوت حقيقية">📞 صوت</button>
                <button type="button" className="btn-pen h-11 px-3" onClick={() => startCall('video')} aria-label="مكالمة فيديو حقيقية">🎥 فيديو</button>
              </>)}
              {active.status !== 'blocked' && (
                <button type="button" className="h-11 px-2 text-sm text-triage-emergency"
                  onClick={() => decide(blockThread, 'connect-blocked', 'اتحظر الرابط')}>حظر</button>
              )}
            </div>

            {active.status === 'pending' && active.requestedAt && (
              <ApprovalCard thread={active}
                onApprove={() => decide(approveThread, 'connect-approved', 'تمت الموافقة — المحادثة اتفتحت')}
                onBlock={() => decide(blockThread, 'connect-blocked', 'اتحظر الرابط')} />
            )}

            <div className="card p-4 flex flex-wrap gap-4 items-center">
              {qr
                ? <span className="rounded-[20px] bg-white p-2.5"><img src={qr} alt="QR دعوة التواصل" className="h-32 w-32" /></span>
                : <span className="skeleton h-36 w-36" aria-hidden="true" />}
              <div className="flex-1 min-w-56 space-y-2">
                <p className="text-sm font-semibold text-ink">دعوة {active.patientName || 'المريض'} — يمسح QR أو يفتح الرابط، ثم توافق أنت.</p>
                <p className="text-xs break-all text-ink-soft" dir="ltr">{invite}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost h-10 px-3 border border-rule" onClick={copyInvite}>نسخ الرابط</button>
                  <button type="button" className="btn-ghost h-10 px-3 border border-rule" onClick={shareInvite}>مشاركة</button>
                  <button type="button" className="btn-ghost h-10 px-3 border border-rule" onClick={() => window.print()}>طباعة QR</button>
                  {active.status === 'pending' && !active.requestedAt && (
                    <button type="button" className="btn-pen h-10 px-4" onClick={() => decide(approveThread, 'connect-approved', 'تمت الموافقة — المحادثة اتفتحت')}>موافقة مسبقة</button>
                  )}
                </div>
              </div>
            </div>

            <EmergencyStrip />
            <ChatBox thread={active} side="clinic" onSend={sendStaff} onRetry={retry}
              onAck={ackRead} onTyping={typing} onReact={react}
              staffName={staffName} staffRole={staffRole}
              typing={typingId === active.id} loading={!ready} />

            {(active.audit || []).length > 0 && (
              <details className="card p-4">
                <summary className="cursor-pointer text-sm font-semibold text-ink">سجل المحادثة ({active.audit.length})</summary>
                <ul className="mt-2 space-y-1 text-[12.5px] text-ink-soft">
                  {[...active.audit].reverse().slice(0, 30).map((a, i) => (
                    <li key={i} className="flex flex-wrap gap-x-2">
                      <span className="font-medium text-ink">{{ 'invite-created': 'إنشاء دعوة', request: 'طلب تواصل', approve: 'موافقة', block: 'حظر', call: 'مكالمة', message: 'رسالة' }[a.type] || a.type}</span>
                      <span>{a.who}</span>
                      <span className="num">{new Date(a.at).toLocaleString('ar-EG')}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        ) : (
          <section className="card p-8 text-center text-ink-soft">أنشئ دعوة لبدء التواصل الآمن.</section>
        )}
      </div>

      {active && (
        <div id="print-sheet" dir="rtl">
          <h1>تواصل آمن مع العيادة — {active.patientName || ''}</h1>
          <p>امسح الرمز أو افتح الرابط، ثم انتظر موافقة العيادة. {PRIVACY_LINE_AR}</p>
          {qr && <img src={qr} alt="QR دعوة التواصل" style={{ width: 220, height: 220 }} />}
          <p dir="ltr">{invite}</p>
        </div>
      )}
      {callOpen && active && (
        <CallOverlay call={call} otherName={active.guardianName || active.patientName || 'ولي الأمر'}
          otherInitials={initials(active.guardianName || active.patientName)}
          onClose={() => setCallOpen(false)} />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}
