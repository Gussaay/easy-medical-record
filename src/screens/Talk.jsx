import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { openVisitChannel } from '../lib/channel.js';
import { loadThreads, saveThreads, tokenOk, canMessage, addMessage } from '../lib/connect.js';
import { ChatBox } from './Connect.jsx';

// Guardian side of «تواصل»: opens from the clinic's invite link/QR.
// No phone number is asked or shown. Nothing can be sent until the
// clinic approves — the same consent gate as the staff inbox.
export default function Talk() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const key = params.get('k') || '';
  const [threads, setThreads] = useState(loadThreads);
  const [name, setName] = useState('');
  const [child, setChild] = useState('');
  const [sent, setSent] = useState(false);
  const ch = useRef(null);
  // Guardian may open the invite on a phone that never saw this thread:
  // create the local stub from the link itself, then request approval.
  useEffect(() => {
    if (id && key && !loadThreads().some((t) => t.id === id)) {
      const stub = { id, token: key, patientId: '', patientName: '', guardianName: '', status: 'pending', createdAt: new Date().toISOString(), approvedAt: null, messages: [] };
      const next = [stub, ...loadThreads()]; saveThreads(next); setThreads(next);
    }
  }, [id, key]);
  const thread = threads.find((t) => t.id === id) || null;
  const valid = tokenOk(thread, key);

  const patch = (fn) => {
    setThreads((list) => { const next = list.map((t) => (t.id === id ? fn(t) : t)); saveThreads(next); return next; });
  };

  useEffect(() => {
    if (!thread) return undefined;
    ch.current = openVisitChannel(id, (m) => {
      if (m.type === 'connect-approved') patch((t) => ({ ...t, status: 'approved' }));
      else if (m.type === 'connect-blocked') patch((t) => ({ ...t, status: 'blocked' }));
      else if (m.type === 'connect-chat' && m.data?.by === 'clinic') patch((t) => addMessage(t, m.data));
    }, {});
    return () => ch.current?.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!thread]);

  if (!thread || !valid) {
    return (
      <main dir="rtl" className="mx-auto max-w-md px-4 py-10">
        <section className="card p-6 text-center space-y-2">
          <h1 className="text-xl font-bold">رابط الدعوة غير صالح</h1>
          <p className="text-sm text-ink-soft">اطلب من العيادة رابطاً أو QR جديداً. لا تحتاج رقم موبايل الطبيب للتواصل.</p>
        </section>
      </main>
    );
  }

  const request = () => {
    patch((t) => ({ ...t, guardianName: name.trim(), patientName: child.trim() || t.patientName }));
    ch.current?.send('connect-request', { name: name.trim(), child: child.trim() });
    setSent(true);
  };
  const sendGuardian = (msg) => {
    patch((t) => addMessage(t, msg));
    ch.current?.send('connect-chat', msg);
  };

  return (
    <main dir="rtl" className="mx-auto max-w-2xl px-4 py-6 space-y-4">
      <header className="rounded-[28px] bg-gradient-to-l from-[#2457F5] to-[#123a9e] p-6 text-white shadow">
        <h1 className="text-2xl font-bold">التواصل مع العيادة</h1>
        <p className="text-sm text-blue-100 mt-1">من غير رقم موبايل، وبعد موافقة العيادة فقط. ليست قناة طوارئ — عند الخطر توجّه لأقرب طوارئ.</p>
      </header>

      {!canMessage(thread) ? (
        <section className="card p-5 space-y-3">
          <h2 className="font-bold">طلب تواصل</h2>
          <label className="block text-sm">اسم ولي الأمر<input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="block text-sm">اسم الطفل<input className="field mt-1" value={child} onChange={(e) => setChild(e.target.value)} placeholder={thread.patientName || ''} /></label>
          <button className="btn-pen h-11 px-5" disabled={!name.trim()} onClick={request}>إرسال الطلب</button>
          <p className="text-sm text-ink-soft">{sent || thread.guardianName
            ? 'وصل طلبك. أول ما العيادة توافق، حتفتح المحادثة هنا.'
            : 'العيادة حتراجع الطلب وتوافق قبل أي رسالة.'}</p>
          {thread.status === 'blocked' && <p className="text-sm text-red-600">العيادة أوقفت هذا الرابط. تواصل مع الاستقبال لإصدار رابط جديد.</p>}
        </section>
      ) : (
        <ChatBox thread={thread} me="guardian" onSend={sendGuardian} />
      )}
    </main>
  );
}
