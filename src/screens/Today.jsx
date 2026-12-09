import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { orderQueue, minutesWaiting, effectiveLevel, STEPS } from '../lib/triage.js';
import { ageLabel } from '../lib/growth.js';
import { can } from '../lib/access.js';
import { LevelTag, LEVEL_COLOR, PageHead } from '../components/ui.jsx';
import ped from '../templates/pediatrics.v1.json';
import { label } from '../lib/templateEngine.js';

const useNow = () => { const [n, setN] = useState(Date.now()); useEffect(() => { const i = setInterval(() => setN(Date.now()), 30000); return () => clearInterval(i); }, []); return n; };

function Slip({ ticket, patient, now, onAction, actionLabel }) {
  const level = ticket.triage ? effectiveLevel(ticket) : null;
  const wait = minutesWaiting(ticket, now);
  // Waiting escalates: amber at half an hour, red at an hour.
  const waitTone = ticket.step === 'done' ? 'text-ink-faint' : wait >= 60 ? 'text-triage-emergency font-semibold' : wait >= 30 ? 'text-triage-priority font-medium' : 'text-ink-faint';
  return (
    <li className="slip relative card ps-4 pe-3 py-3" style={{ boxShadow: `inset 4px 0 0 ${level ? LEVEL_COLOR[level] : 'rgb(var(--rule))'}` }}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="num text-xs text-ink-faint">{ticket.no}</span>
        {ticket.step !== 'done' && <span className={`num text-xs ${waitTone}`}>{wait} min</span>}
      </div>
      <Link to={`/patients/${patient.id}`} className="block mt-1 font-medium hover:text-pen">{patient.name}</Link>
      <div className="text-sm text-ink-soft">{ageLabel(patient.dob)} · {ticket.reason}</div>
      {ticket.triage?.dangerSigns?.length > 0 && (
        <div className="mt-1.5 text-xs text-triage-emergency">{ticket.triage.dangerSigns.map((d) => label(ped.sections[1].fields[0].options.find((o) => o.value === d)?.label, 'en')).join(', ')}</div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <LevelTag ticket={ticket} />
        {onAction && <button className="text-sm font-medium text-pen hover:text-pen-deep" onClick={() => onAction(ticket)}>{actionLabel}</button>}
      </div>
      {ticket.clinician && ticket.step === 'consult' && <div className="text-xs text-ink-faint mt-1">{ticket.clinician}</div>}
    </li>
  );
}

function TriagePanel({ ticket, patient, onClose, onSave }) {
  const { t } = useTranslation();
  const signs = ped.sections[1].fields[0].options;
  const [v, setV] = useState({ temp: '', weight: '', spo2: '', muac: '' });
  const [danger, setDanger] = useState([]);
  const [level, setLevel] = useState('routine');
  const auto = danger.length ? 'emergency' : (Number(v.spo2) && Number(v.spo2) < 90) || (Number(v.muac) && Number(v.muac) < 115) ? 'emergency' : Number(v.temp) >= 38.5 ? 'priority' : null;
  const final = auto && ['emergency', 'priority', 'routine'].indexOf(auto) < ['emergency', 'priority', 'routine'].indexOf(level) ? auto : level;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" onClick={onClose}>
      <form className="h-full w-full max-w-md bg-paper-sheet overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSave({ level: final, dangerSigns: danger, vitals: Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '').map(([k, x]) => [k, Number(x)])) }); }}>
        <p className="num text-sm text-ink-faint">{ticket.no}</p>
        <h2 className="text-xl">{t('triage')}: {patient.name}</h2>
        <p className="text-sm text-ink-soft">{ageLabel(patient.dob)} · {ticket.reason}</p>
        <fieldset className="mt-6 grid grid-cols-2 gap-4">
          {[['temp', 'Temperature', '°C', 0.1], ['weight', 'Weight', 'kg', 0.1], ['spo2', 'SpO₂', '%', 1], ['muac', 'MUAC', 'mm', 1]].map(([k, l, u, step]) => (
            <label key={k} className="block text-sm">{l}
              <span className="relative block mt-1">
                <input type="number" inputMode="decimal" step={step} className="field num text-lg pe-12" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
                <span className="absolute end-3 top-1/2 -translate-y-1/2 text-ink-faint text-sm">{u}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset className="mt-6">
          <legend className="text-sm font-medium">{t('dangerSigns')}</legend>
          <div className="mt-2 ruled border-y border-rule">
            {signs.map((s) => (
              <label key={s.value} className="flex items-center gap-3 py-2.5 text-sm cursor-pointer">
                <input type="checkbox" className="h-4 w-4 accent-[#C8102E]" checked={danger.includes(s.value)} onChange={(e) => setDanger(e.target.checked ? [...danger, s.value] : danger.filter((d) => d !== s.value))} />
                {s.label.en}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-6">
          <legend className="text-sm font-medium">{t('level')}</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {['emergency', 'priority', 'routine'].map((l) => (
              <label key={l} className="cursor-pointer">
                <input type="radio" name="level" className="sr-only peer" checked={level === l} onChange={() => setLevel(l)} />
                <span className="block text-center rounded-slip border border-rule py-2 text-sm peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-pen"
                  style={level === l ? { background: LEVEL_COLOR[l], borderColor: LEVEL_COLOR[l] } : {}}>{t(l)}</span>
              </label>
            ))}
          </div>
          {auto && final !== level && <p className="mt-2 text-sm" style={{ color: LEVEL_COLOR[final] }}>Raised to {t(final)} by the values entered.</p>}
          {final === 'emergency' && <p className="mt-1 text-sm text-ink-soft">This child goes straight to a clinician, ahead of the queue.</p>}
        </fieldset>
        <div className="mt-8 flex gap-2">
          <button type="submit" className="btn-pen flex-1">{t('saveTriage')}</button>
          <button type="button" className="btn-line" onClick={onClose}>{t('cancel')}</button>
        </div>
      </form>
    </div>
  );
}

export default function Today() {
  const { t } = useTranslation();
  const { state, dispatch, user, facility } = useStore();
  const now = useNow();
  const nav = useNavigate();
  const [triaging, setTriaging] = useState(null);
  const byId = useMemo(() => Object.fromEntries(state.patients.map((p) => [p.id, p])), [state.patients]);
  const cols = STEPS.map((s) => ({ step: s, tickets: s === 'done' ? state.tickets.filter((x) => x.step === s).sort((a, b) => b.stepSince - a.stepSince) : orderQueue(state.tickets.filter((x) => x.step === s)) }));

  const action = (step) => {
    if (step === 'checkin' && can(user, 'queue.checkIn')) return [t('sendToTriage'), (tk) => dispatch({ type: 'advance', ticketId: tk.id })];
    if (step === 'triage' && can(user, 'triage.write')) return [t('startTriage'), (tk) => setTriaging(tk)];
    if (step === 'waiting' && can(user, 'queue.callNext')) return [t('callIn'), (tk) => { dispatch({ type: 'advance', ticketId: tk.id }); nav(`/patients/${tk.patientId}?visit=1`); }];
    if (step === 'consult' && can(user, 'note.write')) return [t('openVisit'), (tk) => nav(`/patients/${tk.patientId}?visit=1`)];
    return [null, null];
  };

  const waitingNow = state.tickets.filter((x) => x.step !== 'done').length;
  const urgent = state.tickets.filter((x) => x.step !== 'done' && x.triage && effectiveLevel(x) === 'emergency').length;
  const dateStr = new Date(now).toLocaleDateString(state.lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div>
      <PageHead title={`${facility.clinics[0].name}`} sub={`${dateStr} · ${waitingNow} in clinic${urgent ? ` · ${urgent} emergency` : ''}`}>
        <Link to="/board" className="btn-line">Waiting-room board</Link>
        <Link to="/patients" className="btn-pen">{t('checkIn')}</Link>
      </PageHead>
      <div className="px-5 md:px-8 pb-24 grid gap-4 grid-cols-1 md:grid-cols-5 items-start">
        {cols.map(({ step, tickets }) => {
          const [actionLabel, onAction] = action(step);
          return (
            <section key={step} aria-labelledby={`col-${step}`} className={step === 'done' ? 'opacity-80' : ''}>
              <h2 id={`col-${step}`} className="flex items-baseline justify-between border-b border-rule pb-2 mb-3">
                <span className="font-medium">{t(step)}</span><span className="num text-ink-faint text-sm">{tickets.length}</span>
              </h2>
              <ul className="space-y-2">
                {tickets.map((tk) => byId[tk.patientId] && <Slip key={tk.id} ticket={tk} patient={byId[tk.patientId]} now={now} onAction={onAction} actionLabel={actionLabel} />)}
                {!tickets.length && <li className="text-sm text-ink-faint py-3">Nobody here</li>}
              </ul>
            </section>
          );
        })}
      </div>
      {triaging && <TriagePanel ticket={triaging} patient={byId[triaging.patientId]} onClose={() => setTriaging(null)} onSave={(tr) => { dispatch({ type: 'triage', ticketId: triaging.id, triage: tr }); setTriaging(null); }} />}
    </div>
  );
}
