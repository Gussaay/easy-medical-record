import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { linkProblem, INTAKE, intakeVisible } from '../lib/telemed.js';
import { openVisitChannel } from '../lib/channel.js';
import { findSessionByToken } from '../lib/firestoreChannel.js';
import { useCall } from '../lib/useCall.js';
import { allFields, label } from '../lib/templateEngine.js';
import CallStage from '../components/CallStage.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import { Mark } from '../components/Rail.jsx';
import ped from '../templates/pediatrics.v1.json';

const WORDS = {
  en: { title: 'Video visit', with: 'with', consentHead: 'Before you join', consent: 'I agree to a video, voice or text visit with the clinic. I understand the call is not recorded, and the clinician will write what we discuss in my child’s medical record.', join: 'Join the visit', questions: 'Tell the doctor about your child', questionsNote: 'The doctor sees your answers as you type them.', chat: 'Messages', calling: 'is calling you', voiceCall: 'voice call', videoCall: 'video call', answer: 'Answer', waiting: 'Waiting for the doctor to start the call. You can answer the questions and send messages now.', ended: 'The visit has ended. Thank you.', urgent: 'If your child has any of these signs, the doctor will see it at once. If you cannot reach the doctor, go to the nearest emergency department now.', dir: 'ltr' },
  ar: { title: 'زيارة عن بعد', with: 'مع', consentHead: 'قبل الدخول', consent: 'أوافق على زيارة بالفيديو أو الصوت أو الرسائل مع العيادة. أفهم أن المكالمة لا تُسجَّل، وأن الطبيب سيكتب ما نناقشه في الملف الطبي لطفلي.', join: 'الدخول إلى الزيارة', questions: 'أخبر الطبيب عن طفلك', questionsNote: 'يرى الطبيب إجاباتك أثناء كتابتها.', chat: 'الرسائل', calling: 'يتصل بك', voiceCall: 'مكالمة صوتية', videoCall: 'مكالمة فيديو', answer: 'الرد', waiting: 'في انتظار أن يبدأ الطبيب المكالمة. يمكنك الإجابة على الأسئلة وإرسال الرسائل الآن.', ended: 'انتهت الزيارة. شكراً لك.', urgent: 'إذا ظهرت على طفلك أي من هذه العلامات فسيراها الطبيب فوراً. إذا لم تتمكن من الوصول إلى الطبيب فاذهب إلى أقرب قسم طوارئ الآن.', dir: 'rtl' },
};

const fieldOpts = (id) => allFields(ped).find((f) => f.id === id)?.options || [];

export default function JoinVisit({ token: tokenProp, embedded = false }) {
  const params = useParams();
  const token = tokenProp || params.token;
  const { state } = useStore();
  const { i18n } = useTranslation();
  const [lang, setLang] = useState(embedded ? 'en' : i18n.language === 'ar' ? 'ar' : 'en');
  const W = WORDS[lang];
  const local = state.telemed.find((t) => t.token === token);
  const [remote, setRemote] = useState(null);
  const [checked, setChecked] = useState(false);
  // A link opened on the parent's own phone is not in this browser's store:
  // look the visit up in Firestore by its token.
  useEffect(() => {
    if (local) { setChecked(true); return undefined; }
    let live = true;
    findSessionByToken(token).then((s) => { if (live) { setRemote(s); setChecked(true); } });
    return () => { live = false; };
  }, [token, !!local]); // eslint-disable-line react-hooks/exhaustive-deps
  const session = local || remote;
  const patient = (local && state.patients.find((p) => p.id === session.patientId))
    || (remote ? { name: remote.patientName, guardian: remote.guardianName } : undefined);
  const problem = linkProblem(session);
  const [agreed, setAgreed] = useState(false);
  const [answers, setAnswers] = useState({});
  const [messages, setMessages] = useState([]);
  const [ended, setEnded] = useState(false);
  const ch = useRef(null);
  const call = useCall(ch, 'patient');
  const parentName = patient?.guardian?.split(' (')[0] || 'Parent';

  useEffect(() => {
    if (!session || !agreed) return undefined;
    ch.current = openVisitChannel(session.id, (m) => {
      if (m.type === 'chat') setMessages((l) => [...l, m.data]);
      else if (m.type === 'hello') { ch.current.send('here', { name: parentName }); }
      else if (m.type === 'end') { call.hangup(false); setEnded(true); }
      else call.onSignal(m);
    });
    ch.current.send('hello', { name: parentName });
    return () => { ch.current?.close(); ch.current = null; };
  }, [session?.id, agreed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Each answer reaches the clinician as it is typed.
  useEffect(() => { if (agreed) ch.current?.send('intake', answers); }, [answers, agreed]);

  const set = (id, v) => setAnswers((a) => ({ ...a, [id]: v }));
  const send = (text) => { const msg = { id: `${Date.now()}`, text, by: 'parent', name: parentName, at: Date.now() }; setMessages((l) => [...l, msg]); ch.current?.send('chat', msg); };

  const shell = (children) => (
    <div dir={W.dir} lang={lang} className={embedded ? 'bg-paper min-h-full' : 'min-h-screen bg-paper'}>
      <header className="bg-ink text-white px-5 h-14 flex items-center gap-3">
        <Mark className="h-6 w-6" /><span className="font-medium">{W.title}</span>
        {!embedded && <button className="ms-auto text-sm text-[#9FB0FF]" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'English' : 'العربية'}</button>}
      </header>
      <main className="max-w-xl mx-auto p-5 pb-16">{children}</main>
    </div>
  );

  if (!session && !checked) return shell(<p className="text-ink-soft py-10">{lang === 'ar' ? 'جارٍ التحقق من الرابط…' : 'Checking the link…'}</p>);
  if (problem) return shell(<p className="text-ink-soft py-10">{problem}</p>);
  if (ended) return shell(<p className="text-lg py-10">{W.ended}</p>);
  if (!agreed) return shell(
    <form onSubmit={(e) => { e.preventDefault(); if (agreed !== null) setAgreed(true); }}>
      <p className="text-ink-soft">{W.with} {session.clinician}</p>
      <h1 className="text-2xl mt-1">{patient?.name}</h1>
      <h2 className="font-medium mt-8">{W.consentHead}</h2>
      <label className="mt-3 flex gap-3 items-start card p-4 cursor-pointer">
        <input required type="checkbox" className="mt-1 h-5 w-5 accent-[#2B3FB4]" />
        <span className="text-[15px] leading-relaxed">{W.consent}</span>
      </label>
      <button className="btn-pen w-full h-12 mt-5 text-base">{W.join}</button>
    </form>
  );

  const ringing = call.state === 'ringing';
  const inCall = ['connecting', 'live'].includes(call.state);
  return shell(
    <>
      <p className="text-ink-soft">{W.with} {session.clinician}</p>
      <h1 className="text-2xl mt-1">{patient?.name}</h1>
      {ringing && (
        <div className="mt-4 bg-ink text-white rounded-slip p-4 flex items-center gap-4">
          <span className="flex-1">{session.clinician} {W.calling} ({call.mode === 'video' ? W.videoCall : W.voiceCall})</span>
          <button className="h-11 px-5 rounded-full bg-triage-routine text-white font-medium" onClick={call.accept}>{W.answer}</button>
        </div>
      )}
      {call.error && <p role="alert" className="mt-4 text-sm text-triage-priority">{call.error}</p>}
      {inCall && <div className="mt-4"><CallStage call={call} otherName={session.clinician} otherInitials={session.clinician.replace('Dr. ', '').split(' ').map((w) => w[0]).join('')} status={call.state === 'connecting' ? 'Connecting…' : ''} /></div>}
      {!inCall && !ringing && <p className="mt-4 text-sm text-ink-soft">{W.waiting}</p>}

      <section className="mt-8">
        <h2 className="font-medium text-lg">{W.questions}</h2>
        <p className="text-sm text-ink-soft">{W.questionsNote}</p>
        <div className="mt-3 card px-4 ruled">
          {INTAKE.filter((q) => intakeVisible(q, answers)).map((q) => (
            <div key={q.id} className="py-4">
              <div className="text-[15px] mb-2">{q[lang]}</div>
              {q.type === 'longtext' && <textarea rows="3" className="field h-auto py-2 text-base" value={answers[q.id] || ''} onChange={(e) => set(q.id, e.target.value)} />}
              {q.type === 'number' && <span className="flex items-center gap-2"><input dir="ltr" type="number" inputMode="decimal" step={q.step || 1} className="field w-32 text-base num" value={answers[q.id] ?? ''} onChange={(e) => set(q.id, e.target.value === '' ? '' : Number(e.target.value))} /><span className="text-ink-soft">{q.unit}</span></span>}
              {q.type === 'multi' && (
                <div className="flex flex-wrap gap-2">
                  {fieldOpts(q.id).filter((o) => q.options.includes(o.value)).map((o) => {
                    const on = (answers[q.id] || []).includes(o.value);
                    return <button type="button" key={o.value} aria-pressed={on} onClick={() => set(q.id, on ? answers[q.id].filter((x) => x !== o.value) : [...(answers[q.id] || []), o.value])}
                      className={`rounded-slip border px-3 min-h-[44px] text-[15px] ${on ? (q.id === 'danger_signs' ? 'bg-triage-emergency border-triage-emergency text-white' : 'bg-pen border-pen text-white') : 'border-rule bg-paper-sheet'}`}>{label(o.label, lang)}</button>;
                  })}
                </div>
              )}
              {q.id === 'danger_signs' && (answers.danger_signs || []).length > 0 && <p className="text-sm text-triage-emergency mt-2">{W.urgent}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-medium text-lg mb-3">{W.chat}</h2>
        <ChatPanel messages={messages} me="parent" onSend={send} placeholder={lang === 'ar' ? 'اكتب رسالة' : 'Write a message'} dir={W.dir} />
      </section>
    </>
  );
}
