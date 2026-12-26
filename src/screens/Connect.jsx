import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { openVisitChannel } from '../lib/channel.js';
import {
  makeThread, approveThread, blockThread, canMessage, addMessage, inviteUrl,
  officeOpen, loadThreads, saveThreads, loadSettings, saveSettings,
} from '../lib/connect.js';

// «تواصل» — Wasla-inspired clinic inbox (concept only, original code):
// the guardian reaches the clinic by invite link/QR, never sees the
// doctor's phone number, and cannot message before the clinic approves.
// Messages ride the existing free channel (Firestore + WebRTC in TeleRoom)
// and are kept with the thread — in a medical record nothing disappears.

function useThreadChannel(thread, onEvent) {
  const ch = useRef(null);
  useEffect(() => {
    if (!thread) return undefined;
    ch.current = openVisitChannel(thread.id, (m) => onEvent(m), {});
    return () => ch.current?.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread?.id]);
  return ch;
}

export function ChatBox({ thread, me, onSend }) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [thread.messages?.length]);

  const send = (msg) => { onSend(msg); setText(''); };
  const photo = (file) => {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => send({ by: me, text: 'صورة مرفقة', image: String(rd.result).slice(0, 900000) });
    rd.readAsDataURL(file);
  };
  // Voice note -> text on the device itself (Web Speech API), like Wasla.
  const voice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert('المتصفح ده ما بيدعم تحويل الصوت لنص. جرّب كروم.'); return; }
    const rec = new SR();
    rec.lang = 'ar-EG'; rec.interimResults = false;
    rec.onresult = (e) => send({ by: me, text: e.results[0][0].transcript, voice: true });
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true); rec.start();
  };

  if (!canMessage(thread)) {
    return <p className="card p-5 text-sm text-ink-soft">بانتظار موافقة العيادة — لا يمكن إرسال رسائل قبل الموافقة.</p>;
  }
  return (
    <div className="overflow-hidden rounded-[28px] border border-blue-100 bg-[#eef3ff] shadow-sm">
      <ol className="h-80 overflow-y-auto p-3 space-y-2" aria-live="polite">
        {!thread.messages?.length && <li className="text-sm text-ink-faint">لا رسائل بعد. ابدأ المحادثة.</li>}
        {thread.messages.map((m) => (
          <li key={m.id} className={`max-w-[85%] ${m.by === me ? 'ms-auto text-end' : ''}`}>
            <div className={`inline-block rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed text-start whitespace-pre-wrap shadow-sm ${m.by === me ? 'bg-[#2457F5] text-white rounded-bl-md' : 'bg-white border border-blue-100 rounded-br-md'}`}>
              {m.voice && <span className="block text-[11px] opacity-75">فويس محوّل لنص على الجهاز</span>}
              {m.text}
              {m.image && <img src={m.image} alt="مرفق" className="mt-2 max-h-48 rounded-xl" />}
            </div>
            <div className="text-[11px] text-ink-faint mt-0.5">{new Date(m.at).toLocaleString('ar-EG')}</div>
          </li>
        ))}
        <li ref={end} />
      </ol>
      <form className="flex gap-2 p-3 bg-white/80 backdrop-blur" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send({ by: me, text: text.trim() }); }}>
        <label className="btn-ghost h-11 px-3 grid place-items-center cursor-pointer" title="إرفاق صورة">
          صورة<input type="file" accept="image/*" className="hidden" onChange={(e) => photo(e.target.files?.[0])} />
        </label>
        <button type="button" onClick={voice} className="btn-ghost h-11 px-3">{listening ? 'بيسمع…' : 'فويس'}</button>
        <input className="h-12 text-base flex-1 rounded-full border border-blue-100 bg-[#f4f7ff] px-4 outline-none focus:border-[#2457F5]" value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب رسالة…" aria-label="رسالة" />
        <button className="h-12 px-5 rounded-full bg-[#2457F5] text-white font-bold shadow">إرسال</button>
      </form>
    </div>
  );
}

export default function Connect() {
  const [threads, setThreads] = useState(loadThreads);
  const [activeId, setActiveId] = useState(null);
  const [name, setName] = useState('');
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const [settings, setSettings] = useState(loadSettings);
  const active = threads.find((t) => t.id === activeId) || threads[0] || null;

  const update = (next) => { setThreads(next); saveThreads(next); };
  const patch = (id, fn) => update(threads.map((t) => (t.id === id ? fn(t) : t)));

  const ch = useThreadChannel(active, () => {});
  // Listen on every thread, not only the open one, so a new request or
  // message is never missed while the inbox is on screen.
  useEffect(() => {
    const chans = threads.map((t) => openVisitChannel(t.id, (m) => {
      if (m.type === 'connect-request') {
        setThreads((list) => { const next = list.map((x) => x.id === t.id ? { ...x, guardianName: m.data?.name || x.guardianName, patientName: m.data?.child || x.patientName } : x); saveThreads(next); return next; });
      } else if (m.type === 'connect-chat' && m.data?.by === 'guardian') {
        setThreads((list) => { const next = list.map((x) => x.id === t.id ? addMessage(x, m.data) : x); saveThreads(next); return next; });
      }
    }, {}));
    return () => chans.forEach((c) => c.close());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threads.map((t) => t.id).join(',')]);

  const create = () => {
    const t = makeThread({ patientName: name.trim() });
    update([t, ...threads]); setActiveId(t.id); setName('');
  };
  const invite = active ? inviteUrl(active, window.location.origin + window.location.pathname.replace(/\/$/, '')) : '';
  useEffect(() => { if (invite) QRCode.toDataURL(invite, { width: 220 }).then(setQr).catch(() => setQr('')); }, [invite]);

  const sendStaff = (msg) => {
    if (!active) return;
    patch(active.id, (t) => addMessage(t, msg));
    ch.current?.send('connect-chat', msg);
  };
  const decide = (fn, type) => { if (!active) return; patch(active.id, fn); ch.current?.send(type, {}); };
  const open = officeOpen(settings);

  return (
    <main dir="rtl" className="mx-auto max-w-5xl px-4 py-6 space-y-4">
      <header className="rounded-[28px] bg-gradient-to-l from-[#2457F5] to-[#123a9e] p-6 text-white shadow">
        <h1 className="text-2xl font-bold">تواصل آمن مع المرضى</h1>
        <p className="text-sm text-blue-100 mt-1">رابط أو QR بدل رقم الموبايل، ولا رسالة قبل موافقتك. المحادثة محفوظة مع ملف المريض، والمكالمات من الطب عن بعد.</p>
        <p className="text-xs mt-2">{open ? 'العيادة تستقبل طلبات التواصل الآن.' : 'خارج ساعات الاستقبال — الطلبات تنتظر.'} ليست قناة طوارئ.</p>
      </header>

      <section className="card p-4 flex flex-wrap gap-2 items-end">
        <label className="text-sm flex-1 min-w-48">اسم الطفل لدعوة جديدة
          <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: ليّن" />
        </label>
        <button className="btn-pen h-11 px-4" onClick={create}>إنشاء رابط دعوة</button>
        <label className="text-sm flex items-center gap-2 h-11">
          <input type="checkbox" checked={settings.enabled} onChange={(e) => { const s = { ...settings, enabled: e.target.checked }; setSettings(s); saveSettings(s); }} />
          ساعات استقبال
        </label>
        {settings.enabled && (<>
          <input type="time" className="field h-11 w-28" value={settings.from} onChange={(e) => { const s = { ...settings, from: e.target.value }; setSettings(s); saveSettings(s); }} />
          <input type="time" className="field h-11 w-28" value={settings.to} onChange={(e) => { const s = { ...settings, to: e.target.value }; setSettings(s); saveSettings(s); }} />
        </>)}
      </section>

      <div className="grid md:grid-cols-[280px_1fr] gap-4 items-start">
        <section className="card p-3 space-y-2">
          <h2 className="font-bold px-1">طلبات ومحادثات</h2>
          {!threads.length && <p className="text-sm text-ink-soft px-1">لا دعوات بعد. أنشئ رابطاً وشاركه مع ولي الأمر.</p>}
          {threads.map((t) => (
            <button key={t.id} onClick={() => setActiveId(t.id)} className={`w-full text-start rounded-2xl p-3 border ${active?.id === t.id ? 'border-[#2457F5] bg-blue-50' : 'border-rule'}`}>
              <span className="flex items-center gap-2"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#2457F5] to-[#7aa2ff] text-white font-bold">{(t.patientName || '؟').slice(0, 1)}</span><span className="font-semibold">{t.patientName || 'طفل بدون اسم'}</span></span>
              <span className="text-xs text-ink-soft">{t.guardianName ? `${t.guardianName} · ` : ''}{t.status === 'approved' ? 'معتمد' : t.status === 'blocked' ? 'محظور' : 'بانتظار الموافقة'} · {t.messages?.length || 0} رسالة</span>
            </button>
          ))}
        </section>

        {active && (
          <section className="space-y-3">
            <div className="card p-4 flex flex-wrap gap-4 items-center">
              {qr && <img src={qr} alt="QR دعوة التواصل" className="h-28 w-28 rounded-xl border border-rule" />}
              <div className="flex-1 min-w-56 space-y-2">
                <p className="text-sm font-semibold">دعوة {active.patientName || 'المريض'} — يمسح QR أو يفتح الرابط، ثم توافق أنت.</p>
                <p className="text-xs break-all text-ink-soft" dir="ltr">{invite}</p>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ghost h-10 px-3" onClick={() => { navigator.clipboard?.writeText(invite); setCopied(true); }}>{copied ? 'اتنسخ' : 'نسخ الرابط'}</button>
                  {active.status !== 'approved' && <button className="btn-pen h-10 px-4" onClick={() => decide(approveThread, 'connect-approved')}>موافقة على التواصل</button>}
                  {active.status !== 'blocked' && <button className="btn-ghost h-10 px-3" onClick={() => decide(blockThread, 'connect-blocked')}>حظر</button>}
                  <Link className="btn-ghost h-10 px-3 grid place-items-center" to="/telemedicine">مكالمة صوت / فيديو</Link>
                </div>
              </div>
            </div>
            <ChatBox thread={active} me="clinic" onSend={sendStaff} />
          </section>
        )}
      </div>
    </main>
  );
}
