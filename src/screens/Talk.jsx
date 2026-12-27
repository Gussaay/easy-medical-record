import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { openVisitChannel } from '../lib/channel.js';
import { pushThread, subscribeThread, mergeThreads } from '../lib/connectSync.js';
import {
  loadThreads, saveThreads, tokenOk, canMessage, addMessage, makeThread,
  requestThread, markRead, setMessageStatus, addReaction, officeOpen,
  loadSettings, PRIVACY_LINE_AR, PRIVACY_LINE_EN,
} from '../lib/connect.js';
import { ChatBox, EmergencyStrip, Avatar } from './Connect.jsx';
import { useCall } from '../lib/useCall.js';
import { CallOverlay } from '../components/CallStage.jsx';

// Guardian side of «تواصل آمن»: opens from the clinic's invite link/QR.
// No phone number is asked or shown. Nothing can be sent until the clinic
// approves — the same consent gate as the staff inbox, made visible as a
// waiting room with no composer (Wasla report §2.3). Honest privacy
// wording only: approval-gated, saved in the child's file, carried over
// the clinic channel.

const T = {
  ar: {
    title: 'التواصل مع العيادة',
    subtitle: 'من غير رقم موبايل، وبعد موافقة العيادة فقط.',
    trust: ['مش حتشوف رقم موبايل الطبيب، والعيادة مش حتشوف رقمك', 'العيادة توافق أولاً قبل أي رسالة أو مكالمة', 'المحادثة محفوظة في ملف طفلك عند العيادة'],
    requestTitle: 'طلب تواصل',
    guardian: 'اسم ولي الأمر', child: 'اسم الطفل', sendRequest: 'إرسال الطلب',
    review: 'العيادة حتراجع الطلب وتوافق قبل أي رسالة.',
    waitingTitle: 'وصل طلبك للعيادة',
    waitingNext: ['العيادة تراجع الطلب', 'أول ما توافق، المحادثة حتفتح هنا على طول', 'احتفظ بالرابط ده — هو مفتاحك للتواصل'],
    refresh: 'تحديث الحالة',
    officeClosed: 'العيادة خارج ساعات الاستقبال دلوقتي — الطلب وصل وحيتراجع في أول وقت استقبال.',
    blockedTitle: 'العيادة أوقفت هذا الرابط',
    blockedBody: 'تواصل مع الاستقبال لإصدار رابط جديد.',
    invalidTitle: 'رابط الدعوة غير صالح',
    invalidBody: 'اطلب من العيادة رابطاً أو QR جديداً. لا تحتاج رقم موبايل الطبيب للتواصل.',
    approved: 'العيادة وافقت — تقدر تبعت دلوقتي.',
    failed: 'الرسالة ما وصلتش — اضغط عليها للإعادة',
    toggle: 'English',
  },
  en: {
    title: 'Contact the clinic',
    subtitle: 'No phone number needed, and only after the clinic approves.',
    trust: ['You never see the doctor’s phone number, and the clinic never sees yours', 'The clinic approves first, before any message or call', 'The conversation is saved in your child’s clinic file'],
    requestTitle: 'Request contact',
    guardian: 'Guardian name', child: 'Child name', sendRequest: 'Send request',
    review: 'The clinic will review the request and approve before any message.',
    waitingTitle: 'Your request reached the clinic',
    waitingNext: ['The clinic reviews your request', 'As soon as it approves, the chat opens right here', 'Keep this link — it is your key to contact'],
    refresh: 'Refresh status',
    officeClosed: 'The clinic is outside receiving hours right now — your request arrived and will be reviewed at the next receiving time.',
    blockedTitle: 'The clinic stopped this link',
    blockedBody: 'Contact reception for a new link.',
    invalidTitle: 'This invite link is not valid',
    invalidBody: 'Ask the clinic for a new link or QR. You do not need the doctor’s phone number.',
    approved: 'The clinic approved — you can message now.',
    failed: 'Message not delivered — tap it to retry',
    toggle: 'العربية',
  },
};

export default function Talk() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const key = params.get('k') || '';
  const [lang, setLang] = useState('ar');
  const t = T[lang];
  const [threads, setThreads] = useState(loadThreads);
  const [name, setName] = useState('');
  const [child, setChild] = useState('');
  const [sent, setSent] = useState(false);
  const [toast, setToast] = useState('');
  const [typing, setTyping] = useState(false);
  const ch = useRef(null);
  const call = useCall(ch, 'patient');
  const callRef = useRef(call); callRef.current = call;
  const [callDismissed, setCallDismissed] = useState(false);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);

  // Guardian may open the invite on a phone that never saw this thread:
  // create the local stub from the link itself, then request approval.
  useEffect(() => {
    if (id && key && !loadThreads().some((x) => x.id === id)) {
      const stub = { ...makeThread(), id, token: key };
      const next = [stub, ...loadThreads()]; saveThreads(next); setThreads(next);
    }
  }, [id, key]);
  const thread = threads.find((x) => x.id === id) || null;
  const valid = tokenOk(thread, key);
  const open = officeOpen(loadSettings());

  const patch = (fn) => {
    setThreads((list) => { const next = list.map((x) => (x.id === id ? fn(x) : x)); saveThreads(next); const c = next.find((x) => x.id === id); if (c) pushThread(c); return next; });
  };
  // Live thread from Firestore: approval and clinic messages arrive here
  // even if the realtime channel missed them.
  useEffect(() => {
    if (!id || !key) return undefined;
    return subscribeThread(id, key, (remote) => {
      setThreads((list) => { const next = mergeThreads(list, [remote]); saveThreads(next); return next; });
    });
  }, [id, key]);
  const send = (type, data) => { if (!ch.current) throw new Error('no channel'); ch.current.send(type, data); };
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  useEffect(() => {
    if (!thread) return undefined;
    ch.current = openVisitChannel(id, (m) => {
      const d = m.data || {};
      if (m.type === 'connect-approved') {
        patch((x) => ({ ...x, status: 'approved', approvedAt: x.approvedAt || new Date().toISOString() }));
      } else if (m.type === 'connect-blocked') {
        patch((x) => ({ ...x, status: 'blocked', blockedAt: new Date().toISOString() }));
      } else if (m.type === 'connect-chat' && d.by === 'clinic') {
        patch((x) => addMessage(x, { ...d, status: 'delivered' }));
        try { ch.current?.send('connect-ack', { id: d.id, status: 'delivered' }); } catch { /* best-effort */ }
        if (document.visibilityState === 'visible') {
          patch((x) => markRead(x, 'guardian'));
          try {
            ch.current?.send('connect-ack', { id: d.id, status: 'read' });
            ch.current?.send('connect-read', { ids: [d.id] });
          } catch { /* best-effort */ }
        }
      } else if (m.type === 'connect-ack' && d.id) {
        patch((x) => setMessageStatus(x, d.id, d.status));
      } else if (m.type === 'connect-read') {
        patch((x) => (d.ids || []).reduce((acc, mid) => setMessageStatus(acc, mid, 'read'), x));
      } else if (m.type === 'connect-typing' && d.by === 'clinic') {
        setTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), 3500);
      } else if (m.type === 'connect-reaction' && d.messageId) {
        patch((x) => addReaction(x, d.messageId, d.emoji, 'clinic'));
      } else if (['ring', 'offer', 'ice', 'hangup'].includes(m.type)) {
        if (m.type === 'ring') setCallDismissed(false);
        callRef.current.onSignal(m);
      }
    }, {});
    return () => ch.current?.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!thread]);

  const dir = lang === 'en' ? 'ltr' : 'rtl';
  const toggle = (
    <button type="button" className="btn-ghost h-10 px-3 border border-white/40 text-white"
      onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>{t.toggle}</button>
  );

  if (!thread || !valid) {
    return (
      <main dir={dir} lang={lang} className="mx-auto max-w-md px-4 py-10 space-y-4">
        <div className="flex justify-end">
          <button type="button" className="btn-ghost h-10 px-3 border border-rule" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>{t.toggle}</button>
        </div>
        <section className="card p-6 text-center space-y-2">
          <h1 className="text-xl font-bold text-ink">{t.invalidTitle}</h1>
          <p className="text-sm text-ink-soft">{t.invalidBody}</p>
        </section>
        <EmergencyStrip lang={lang} />
      </main>
    );
  }

  const request = () => {
    patch((x) => requestThread(x, { guardianName: name.trim(), patientName: child.trim() }));
    try { send('connect-request', { name: name.trim(), child: child.trim() }); } catch { /* shown as waiting; clinic sees it on reconnect */ }
    setSent(true);
  };
  const deliver = (msg) => {
    try {
      send('connect-chat', msg);
      patch((x) => setMessageStatus(x, msg.id, 'sent'));
    } catch {
      patch((x) => setMessageStatus(x, msg.id, 'failed'));
      showToast(t.failed);
    }
  };
  const sendGuardian = (msg) => { patch((x) => addMessage(x, msg)); deliver(msg); };
  const retry = (msg) => {
    patch((x) => setMessageStatus(x, msg.id, 'sending'));
    deliver({ ...msg, status: 'sending' });
  };
  const ackRead = (ids) => {
    patch((x) => markRead(x, 'guardian'));
    try {
      send('connect-read', { ids });
      ids.forEach((mid) => send('connect-ack', { id: mid, status: 'read' }));
    } catch { /* best-effort */ }
  };
  const onTyping = () => {
    if (Date.now() - lastTypingSent.current < 2000) return;
    lastTypingSent.current = Date.now();
    try { send('connect-typing', { by: 'guardian' }); } catch { /* presence only */ }
  };
  const react = (messageId, emoji) => {
    patch((x) => addReaction(x, messageId, emoji, 'guardian'));
    try { send('connect-reaction', { messageId, emoji, by: 'guardian' }); } catch { /* best-effort */ }
  };

  const waiting = thread.status === 'pending' && (sent || thread.requestedAt || thread.guardianName);

  return (
    <main dir={dir} lang={lang} className="mx-auto max-w-2xl px-4 py-6 space-y-4">
      <header className="rounded-[28px] bg-gradient-to-l from-[#2457F5] to-[#123a9e] p-6 text-white shadow">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold">{t.title}</h1>
            <p className="text-sm text-blue-100 mt-1">{t.subtitle}</p>
          </div>
          {toggle}
        </div>
      </header>
      <EmergencyStrip lang={lang} />

      <section className="card p-5" aria-label={lang === 'en' ? 'How this works' : 'إزاي التواصل بيشتغل'}>
        <ul className="space-y-2.5">
          {t.trust.map((line, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[15px] text-ink">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-pen-wash text-pen" aria-hidden="true">✓</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      {thread.status === 'blocked' ? (
        <section className="card p-6 text-center space-y-2" role="alert">
          <span className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-tint-emergency text-2xl" aria-hidden="true">⛔</span>
          <h2 className="text-lg font-bold text-ink">{t.blockedTitle}</h2>
          <p className="text-sm text-ink-soft">{t.blockedBody}</p>
        </section>
      ) : canMessage(thread) ? (
        <>
          <p className="text-sm font-medium text-triage-routine">● {t.approved}</p>
          <ChatBox thread={thread} side="guardian" onSend={sendGuardian} onRetry={retry}
            onAck={ackRead} onTyping={onTyping} onReact={react}
            typing={typing} lang={lang} />
        </>
      ) : waiting ? (
        <section className="card p-6 space-y-4 text-center" aria-live="polite">
          <span className="mx-auto block w-fit animate-pulse"><Avatar name={thread.patientName || thread.guardianName} size={84} /></span>
          <h2 className="text-xl font-bold text-ink">{t.waitingTitle}</h2>
          <ol className="mx-auto max-w-sm space-y-2 text-start">
            {t.waitingNext.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[15px] text-ink">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#2457F5] text-[12px] font-bold text-white num">{i + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
          {!open && <p className="text-sm text-triage-priority">{t.officeClosed}</p>}
          <button type="button" className="btn-ghost h-11 px-4 border border-rule"
            onClick={() => setThreads(loadThreads())}>{t.refresh}</button>
        </section>
      ) : (
        <section className="card p-5 space-y-3">
          <h2 className="font-bold text-ink">{t.requestTitle}</h2>
          <label className="block text-sm text-ink">{t.guardian}
            <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
          <label className="block text-sm text-ink">{t.child}
            <input className="field mt-1" value={child} onChange={(e) => setChild(e.target.value)} placeholder={thread.patientName || ''} />
          </label>
          <button type="button" className="btn-pen h-12 w-full text-base font-bold" disabled={!name.trim()} onClick={request}>{t.sendRequest}</button>
          <p className="text-sm text-ink-soft">{t.review}</p>
          {!open && <p className="text-sm text-triage-priority">{t.officeClosed}</p>}
        </section>
      )}

      <EmergencyStrip lang={lang} />
      <p className="px-1 text-center text-[12.5px] leading-relaxed text-ink-faint">
        {lang === 'en' ? PRIVACY_LINE_EN : PRIVACY_LINE_AR}
      </p>
      {!callDismissed && call.state !== 'idle' && (
        <CallOverlay call={call} lang={lang}
          otherName={lang === 'en' ? 'The clinic' : 'العيادة'} otherInitials="عي"
          onClose={() => setCallDismissed(true)} />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}
