import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { ageInMonths, ageLabel } from '../lib/growth.js';
import { pendingCapture, applyCapture, appendTo, INTAKE, joinUrl, linkProblem } from '../lib/telemed.js';
import { openVisitChannel } from '../lib/channel.js';
import { publishSession } from '../lib/firestoreChannel.js';
import { useCall, useCaptions } from '../lib/useCall.js';
import { allFields, label } from '../lib/templateEngine.js';
import CallStage from '../components/CallStage.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import VisitForm from '../components/VisitForm.jsx';
import { NoAccess, LEVEL_COLOR } from '../components/ui.jsx';
import JoinVisit from './JoinVisit.jsx';
import ped from '../templates/pediatrics.v1.json';
import { runChecks } from '../lib/cds.js';

const F = Object.fromEntries(allFields(ped).map((f) => [f.id, f]));
const show = (id, v, lang) => {
  const f = F[id];
  if (Array.isArray(v)) return v.map((x) => label(f.options?.find((o) => o.value === x)?.label, lang) || x).join(', ');
  return `${v}${f?.unit ? ` ${f.unit}` : ''}`;
};

export default function TeleRoom() {
  const { id } = useParams();
  const nav = useNavigate();
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const { state, dispatch, user } = useStore();
  const session = state.telemed.find((t) => t.id === id);
  const patient = session && state.patients.find((p) => p.id === session.patientId);
  const ch = useRef(null);
  const call = useCall(ch, 'clinician');
  const captions = useCaptions(lang);
  const [parentOnline, setParentOnline] = useState(false);
  const [intake, setIntake] = useState(session?.intake || {});
  const [messages, setMessages] = useState(session?.messages || []);
  const [values, setValues] = useState({});
  const [handled, setHandled] = useState({});
  const [flash, setFlash] = useState({});
  const [preview, setPreview] = useState(false);
  const [copied, setCopied] = useState('');
  const [demoLine, setDemoLine] = useState(false);

  // Publish the visit's card so the link opens on the parent's own phone.
  useEffect(() => { if (session && patient) publishSession(session, patient); }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!session) return undefined;
    ch.current = openVisitChannel(session.id, (m) => {
      if (m.type === 'hello') { setParentOnline(true); ch.current.send('here', { name: user.name }); }
      else if (m.type === 'here') setParentOnline(true);
      else if (m.type === 'intake') setIntake(m.data || {});
      else if (m.type === 'chat') setMessages((l) => [...l, m.data]);
      else call.onSignal(m);
    }, { onFallback: () => setDemoLine(true) });
    ch.current.send('hello', { name: user.name });
    return () => { ch.current?.close(); ch.current = null; };
  }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the chat and answers on the session so a reload does not lose them.
  useEffect(() => { if (session) dispatch({ type: 'teleUpdate', id: session.id, patch: { messages, intake } }); }, [messages, intake]); // eslint-disable-line react-hooks/exhaustive-deps

  const pending = useMemo(() => Object.fromEntries(Object.entries(pendingCapture(intake, values)).filter(([k, v]) => handled[k] !== JSON.stringify(v))), [intake, values, handled]);
  const glow = (ids) => { setFlash(Object.fromEntries(ids.map((k) => [k, true]))); setTimeout(() => setFlash({}), 2500); };
  const accept = (ids) => {
    const pick = Object.fromEntries(ids.map((k) => [k, pending[k]]));
    setValues((v) => applyCapture(v, pick));
    setHandled((h) => ({ ...h, ...Object.fromEntries(ids.map((k) => [k, JSON.stringify(pending[k])])) }));
    glow(ids);
  };
  const dismiss = (k) => setHandled((h) => ({ ...h, [k]: JSON.stringify(pending[k]) }));
  const addText = (field, text) => { setValues((v) => appendTo(v, field, text)); glow([field]); };

  if (!session || !patient) return <p className="p-8">This visit was not found. <Link className="text-pen" to="/telemedicine">Back to telemedicine</Link></p>;
  if (!can(user, 'note.write', { facilityId: patient.facilityId })) return <NoAccess />;
  const ctx = { ageMonths: ageInMonths(patient.dob), sex: patient.sex };
  const link = joinUrl(session, `${window.location.origin}${window.location.pathname}`);
  const problem = linkProblem(session);
  const danger = (pending.danger_signs || []).length > 0;
  const send = (text) => { const msg = { id: `${Date.now()}`, text, by: 'clinician', name: user.name, at: Date.now() }; setMessages((l) => [...l, msg]); ch.current?.send('chat', msg); };
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); setCopied('Link copied'); } catch { setCopied('Select the link and copy it'); } setTimeout(() => setCopied(''), 2500); };
  const inCall = ['calling', 'connecting', 'live'].includes(call.state);
  const status = { idle: parentOnline ? 'In the waiting room' : 'Has not opened the link yet', calling: 'Ringing…', connecting: 'Connecting…', live: '', ended: 'Call ended', error: 'Call did not connect' }[call.state];

  return (
    <div className="pb-24">
      <header className="sticky top-0 z-20 bg-paper-sheet border-b border-rule px-5 md:px-8 py-3 flex flex-wrap items-center gap-x-8 gap-y-2">
        <div>
          <h1 className="text-[20px] leading-tight">{patient.name}</h1>
          <p className="text-sm text-ink-soft num">{patient.mrn} · {ageLabel(patient.dob)} · Telemedicine</p>
        </div>
        <div className="text-sm"><div className="text-ink-faint">Allergies</div>{patient.allergies?.length ? <div className="text-triage-emergency font-medium">{patient.allergies.join(', ')}</div> : <div className="text-ink-soft">None known</div>}</div>
        <div className="text-sm flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${parentOnline ? 'bg-triage-routine' : 'bg-rule'}`} />{patient.guardian?.split(' (')[0]}: {parentOnline ? 'online' : 'not joined'}</div>
        <div className="ms-auto flex flex-wrap gap-2">
          <button className="btn-line" onClick={() => copy(link)}>{copied || 'Copy visit link'}</button>
          <button className="btn-line" onClick={() => setPreview((p) => !p)}>{preview ? 'Hide parent’s screen' : 'Show parent’s screen'}</button>
        </div>
      </header>

      <div className="px-5 md:px-8 pt-5 grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <main className="min-w-0">
          {problem && <p className="mb-4 text-sm text-triage-priority">{problem}</p>}
          <CallStage call={call} otherName={patient.guardian?.split(' (')[0]} otherInitials={patient.name.split(' ').map((w) => w[0]).join('')} status={status} />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!inCall && <>
              <button className="btn-pen" onClick={() => call.ring('video')} disabled={!parentOnline} title={parentOnline ? '' : 'The parent has to open the link first'}>Start video call</button>
              <button className="btn-line" onClick={() => call.ring('voice')} disabled={!parentOnline}>Start voice call</button>
            </>}
            {call.state === 'calling' && <button className="btn-line" onClick={() => call.hangup()}>Cancel call</button>}
            <span className="text-sm text-ink-soft">{parentOnline ? 'Text chat is open. Calls are not recorded.' : 'Send the link to the parent. Text, voice and video start once they open it.'}</span>
          </div>
          {demoLine && <p className="mt-2 text-xs text-triage-priority">Demo line: the internet line could not be opened, so this visit currently works only between tabs of this browser. Deploy the Firestore rules and enable Anonymous sign-in (see the telemedicine note in the README) to let parents join from their phones.</p>}
          {call.error && <p role="alert" className="mt-2 text-sm text-triage-priority">{call.error}</p>}

          <h2 className="text-lg mt-8 mb-3">{label(ped.title, lang)} by telemedicine <span className="text-sm text-ink-faint">Parent answers move in when you accept them</span></h2>
          <VisitForm template={ped} patient={patient} ctx={ctx} canSign={can(user, 'note.sign')} values={values} onValues={setValues} highlight={flash} signLabel="Sign visit and end" getChecks={(v) => runChecks({ template: ped, values: v, patient, encounters: state.encounters })}
            onSign={(vals, flags) => {
              dispatch({ type: 'signEncounter', patientId: patient.id, values: vals, flags, telemed: { mode: call.mode || 'text', messages: messages.map(({ name, text, at }) => ({ name, text, at })), minutes: call.startedAt ? Math.round((Date.now() - call.startedAt) / 60000) : 0 } });
              ch.current?.send('end'); call.hangup(false); dispatch({ type: 'teleEnd', id: session.id });
              nav(`/patients/${patient.id}`);
            }} />
        </main>

        <aside className="xl:sticky xl:top-24 self-start space-y-5 min-w-0">
          <section aria-labelledby="live" className="card">
            <div className="flex items-baseline justify-between px-4 pt-3">
              <h2 id="live" className="font-medium">From the parent, live</h2>
              {Object.keys(pending).length > 1 && <button className="text-sm text-pen font-medium" onClick={() => accept(Object.keys(pending))}>Add all to visit</button>}
            </div>
            {danger && <p role="alert" className="mx-4 mt-2 text-sm text-white px-3 py-2 rounded-slip" style={{ background: LEVEL_COLOR.emergency }}>The parent reports a danger sign. Assess now and arrange an in-person emergency visit if confirmed.</p>}
            <ul className="ruled px-4 py-1">
              {!Object.keys(pending).length && <li className="py-3 text-sm text-ink-faint">{Object.keys(intake).length ? 'Everything the parent sent is in the visit.' : 'Answers appear here as the parent types them.'}</li>}
              {INTAKE.filter((q) => pending[q.id] !== undefined).map((q) => (
                <li key={q.id} className="py-2.5">
                  <div className="text-xs text-ink-faint">{label(F[q.id].label, lang)}</div>
                  <div className={`text-sm ${q.id === 'danger_signs' ? 'text-triage-emergency font-medium' : ''}`}>{show(q.id, pending[q.id], lang)}</div>
                  <div className="flex gap-4 mt-1 text-sm"><button className="text-pen font-medium" onClick={() => accept([q.id])}>Add to visit</button><button className="text-ink-faint" onClick={() => dismiss(q.id)}>Ignore</button></div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Chat">
            <ChatPanel messages={messages} me="clinician" onSend={send} height="h-64"
              actions={(m) => [
                <button key="c" className="text-xs text-pen" onClick={() => addText('main_complaint', m.text)}>Add to complaint</button>,
                <button key="p" className="text-xs text-pen" onClick={() => addText('plan', m.text)}>Add to plan</button>,
              ]} />
          </section>

          <section className="card p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-medium">Live captions</h2>
              {captions.supported && <button className="text-sm text-pen font-medium" onClick={captions.on ? captions.stop : captions.start}>{captions.on ? 'Stop' : 'Start'}</button>}
            </div>
            {!captions.supported && <p className="text-sm text-ink-faint mt-1">This browser has no speech recognition. Chrome on a computer or Android does.</p>}
            {captions.supported && <p className="text-xs text-ink-faint mt-1">Turns speech on this device into text you can add to the visit. Nothing is saved unless you add it.</p>}
            <ol className="mt-2 space-y-2 max-h-48 overflow-y-auto">
              {captions.lines.slice(-12).map((l) => (
                <li key={l.id} className="text-sm">{l.text}
                  <span className="ms-2 inline-flex gap-3"><button className="text-xs text-pen" onClick={() => addText('main_complaint', l.text)}>Complaint</button><button className="text-xs text-pen" onClick={() => addText('plan', l.text)}>Plan</button></span>
                </li>
              ))}
              {captions.interim && <li className="text-sm text-ink-faint">{captions.interim}</li>}
            </ol>
          </section>
        </aside>
      </div>

      {preview && (
        <div className="fixed inset-y-0 end-0 z-40 w-full max-w-[420px] border-s border-rule bg-paper shadow-2xl flex flex-col">
          <div className="flex items-center justify-between px-4 h-11 bg-pen-wash text-pen-deep text-sm"><span>The parent&rsquo;s screen (demo preview)</span><button onClick={() => setPreview(false)} className="font-medium">Close</button></div>
          <div className="flex-1 overflow-y-auto"><JoinVisit token={session.token} embedded /></div>
        </div>
      )}
    </div>
  );
}
