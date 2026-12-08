import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { ageInMonths, ageLabel } from '../lib/growth.js';
import { can } from '../lib/access.js';
import { label, allFields } from '../lib/templateEngine.js';
import GrowthSpark from '../components/GrowthSpark.jsx';
import VisitForm from '../components/VisitForm.jsx';
import { LevelTag, NoAccess } from '../components/ui.jsx';
import ped from '../templates/pediatrics.v1.json';
import PatientCard from '../components/PatientCard.jsx';
import { immunizationStatus } from '../lib/immunization.js';
import { runChecks } from '../lib/cds.js';
import { findDuplicates } from '../lib/identity.js';

const IMM_COLOR = { overdue: 'text-triage-emergency', due: 'text-triage-priority', upcoming: 'text-ink-soft' };

function MergePanel({ patient, onMerge, onClose, patients }) {
  const dups = findDuplicates(patient, patients);
  const [pick, setPick] = useState(dups[0]?.patient.id || '');
  const [sure, setSure] = useState(false);
  const other = patients.find((p) => p.id === pick);
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" onClick={onClose}>
      <div className="h-full w-full max-w-md bg-paper-sheet overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl">Merge a duplicate record</h2>
        <p className="text-sm text-ink-soft mt-1">Visits, appointments, growth points, allergies and vaccine doses move into <b>{patient.name}</b> ({patient.mrn}). The other record stays as an alias, so its old number still finds this child.</p>
        {!dups.length && <p className="mt-6 text-sm">No likely duplicates found for this child.</p>}
        <ul className="mt-5 ruled border-y border-rule">
          {dups.map((d) => (
            <li key={d.patient.id}><label className="flex gap-3 py-3 cursor-pointer">
              <input type="radio" name="dup" checked={pick === d.patient.id} onChange={() => setPick(d.patient.id)} className="mt-1" />
              <span><span className="font-medium">{d.patient.name}</span><br /><span className="num text-sm text-ink-soft">{d.patient.mrn} · born {d.patient.dob} · {d.patient.phone || 'no phone'}</span><br /><span className="text-xs text-ink-faint">{d.reasons.join(', ')}</span></span>
            </label></li>
          ))}
        </ul>
        {other && <label className="mt-5 flex gap-2 text-sm"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />I have checked with the guardian that {other.name} ({other.mrn}) is the same child.</label>}
        <div className="mt-6 flex gap-2">
          <button className="btn-pen" disabled={!other || !sure} onClick={() => onMerge(other)}>Merge into this record</button>
          <button className="btn-line" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

const optLabel = (fieldId, v, lang) => label(allFields(ped).find((f) => f.id === fieldId)?.options?.find((o) => o.value === v)?.label, lang) || v;

export default function PatientRecord() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { state, dispatch, user } = useStore();
  const p = state.patients.find((x) => x.id === id);
  const [justSigned, setJustSigned] = useState(false);
  const [card, setCard] = useState(false);
  const [merging, setMerging] = useState(false);
  const { facility } = useStore();
  useEffect(() => { if (p) dispatch({ type: 'viewPatient', patientId: p.id }); }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const visits = useMemo(() => state.encounters.filter((e) => e.patientId === id).sort((a, b) => (a.date < b.date ? 1 : -1)), [state.encounters, id]);
  const ticket = state.tickets.find((x) => x.patientId === id && x.step !== 'done');
  if (p?.mergedInto) { const k = state.patients.find((x) => x.id === p.mergedInto); return <p className="p-8">This record ({p.mrn}) was merged into <Link className="text-pen" to={`/patients/${k?.id}`}>{k?.name} ({k?.mrn})</Link>.</p>; }
  if (!p) return <p className="p-8">No patient with this link. <Link className="text-pen" to="/patients">Back to patients</Link></p>;
  if (!can(user, 'patient.readNames', { facilityId: p.facilityId })) return <NoAccess />;
  const ctx = { ageMonths: ageInMonths(p.dob), sex: p.sex };
  const visitOpen = params.get('visit') === '1';
  const canWrite = can(user, 'note.write', { facilityId: p.facilityId });

  return (
    <div className="pb-24">
      {/* The header strip: who this child is, at a glance, on every scroll. */}
      <header className="sticky top-0 z-20 bg-paper-sheet border-b border-rule">
        <div className="px-5 md:px-8 py-4 flex flex-wrap items-center gap-x-8 gap-y-3">
          <div className="min-w-[220px]">
            <h1 className="text-[22px] leading-tight">{p.name}</h1>
            <p className="text-sm text-ink-soft num" dir="ltr" style={{ textAlign: 'start' }}>{p.mrn} · {ageLabel(p.dob)} · {t(p.sex)}</p>
          </div>
          <div className="text-sm">
            <div className="text-ink-faint">{t('allergies')}</div>
            {p.allergies?.length ? <div className="text-triage-emergency font-medium">{p.allergies.join(', ')}</div> : <div className="text-ink-soft">{t('noAllergies')}</div>}
          </div>
          {p.problems?.length > 0 && <div className="text-sm"><div className="text-ink-faint">{t('problems')}</div><div>{p.problems.join(', ')}</div></div>}
          <div className="text-sm hidden lg:block"><div className="text-ink-faint">{t('guardian')}</div><div>{p.guardian}</div></div>
          {(() => { const late = immunizationStatus(p, state.encounters).filter((s) => s.status === 'overdue').length; return <div className="text-sm"><div className="text-ink-faint">Vaccines</div><div className={late ? 'text-triage-emergency font-medium' : 'text-triage-routine'}>{late ? `${late} overdue` : 'Up to date'}</div></div>; })()}
          <div className="ms-auto"><GrowthSpark patient={p} /></div>
        </div>
      </header>

      <div className="px-5 md:px-8 pt-6 grid xl:grid-cols-[1fr_340px] gap-8 chart-paper min-h-[70vh]">
        <main>
          {justSigned && <p role="status" className="mb-4 text-sm text-triage-routine">Visit signed and added to the timeline.</p>}
          {visitOpen && canWrite ? (
            <>
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="text-lg">{label(ped.title, lang)} <span className="text-ink-faint text-sm">template v{ped.version}</span></h2>
                {ticket && <LevelTag ticket={ticket} />}
              </div>
              <VisitForm template={ped} patient={p} ctx={ctx} canSign={can(user, 'note.sign')} getChecks={(values) => runChecks({ template: ped, values, patient: p, encounters: state.encounters })}
                initial={ticket?.triage ? { ...Object.fromEntries(Object.entries(ticket.triage.vitals || {}).map(([k, v]) => [k, String(v)])), ...(ticket.triage.dangerSigns?.length ? { danger_signs: ticket.triage.dangerSigns } : {}) } : {}}
                onSign={(values, flags) => { dispatch({ type: 'signEncounter', patientId: p.id, values, flags }); setParams({}); setJustSigned(true); window.scrollTo(0, 0); }} />
            </>
          ) : (
            <div className="bg-paper-sheet border border-rule p-6">
              <p className="text-ink-soft">{ticket ? t('inClinic', { step: t(ticket.step) }) : t('notInClinic')}</p>
              {canWrite ? <div className="mt-4 flex flex-wrap gap-2"><button className="btn-pen" onClick={() => setParams({ visit: '1' })}>{t('startVisit')}</button><button className="btn-line" onClick={() => { dispatch({ type: 'teleCreate', patientId: p.id, mode: 'video' }); nav('/telemedicine'); }}>Start a telemedicine visit</button></div>
                : <p className="text-sm text-ink-faint mt-2">{t('clinicianOnly')}</p>}
            </div>
          )}
        </main>
        <aside aria-labelledby="past" className="xl:sticky xl:top-28 self-start">
          <div className="flex flex-wrap gap-x-4 gap-y-1 mb-5 text-sm">
            <button className="text-pen font-medium" onClick={() => setCard(true)}>Patient card</button>
            {can(user, 'patient.merge') && <button className="text-pen font-medium" onClick={() => setMerging(true)}>Merge a duplicate</button>}
            {(p.ids || []).filter((x) => x.type === 'national').map((x) => <span key={x.value} className="text-ink-soft num">National ID {x.value}</span>)}
          </div>
          <h2 className="font-medium border-b-2 border-ink pb-1.5">Immunizations</h2>
          <ul className="mt-2 mb-6 text-sm">
            {immunizationStatus(p, state.encounters).slice(0, 5).map((s) => (
              <li key={s.vaccine} className="flex justify-between py-1"><span>{s.label}</span><span className={`num ${IMM_COLOR[s.status]}`}>{s.status === 'upcoming' ? `due ${new Date(s.due).toISOString().slice(0, 10)}` : s.status}</span></li>
            ))}
            {!immunizationStatus(p, state.encounters).length && <li className="text-ink-soft py-1">Schedule complete</li>}
            <li className="text-xs text-ink-faint pt-1">Demo schedule. Confirm against the national EPI schedule.</li>
          </ul>
          <h2 id="past" className="font-medium border-b-2 border-ink pb-1.5">{t('pastVisits')}</h2>
          {!visits.length && <p className="text-sm text-ink-soft mt-3">{t('noVisits')}</p>}
          <ol className="relative mt-3 ms-2 border-s border-rule">
            {visits.map((e) => (
              <li key={e.id} className="ps-5 pb-5 relative">
                <span className="absolute -start-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-pen" />
                <div className="num text-sm text-ink-faint">{e.date} · {e.by}</div>
                <div className="mt-1 font-medium">{(e.values.classification || []).map((c) => optLabel('classification', c, lang)).join(', ') || 'Visit'}</div>
                <div className="num text-sm text-ink-soft mt-0.5" dir="auto">{['weight', 'temp', 'muac'].filter((k) => e.values[k]).map((k) => `${label(allFields(ped).find((f) => f.id === k).label, lang)} ${e.values[k]}${allFields(ped).find((f) => f.id === k).unit === '°C' ? '°' : ' ' + allFields(ped).find((f) => f.id === k).unit}`).join(' · ')}</div>
                {e.values.plan && <p className="text-sm mt-1">{e.values.plan}</p>}
                {e.telemed && <p className="text-xs text-pen mt-1">Telemedicine, {e.telemed.mode}{e.telemed.minutes ? `, ${e.telemed.minutes} min` : ''}{e.telemed.messages?.length ? `, ${e.telemed.messages.length} messages` : ''}</p>}
                {e.flags?.length > 0 && <p className="text-xs text-triage-emergency mt-1">{e.flags.length} alert{e.flags.length > 1 ? 's' : ''} at the visit</p>}
              </li>
            ))}
          </ol>
        </aside>
      </div>
      {card && <PatientCard patient={p} facility={facility} onClose={() => setCard(false)} />}
      {merging && <MergePanel patient={p} patients={state.patients} onClose={() => setMerging(false)} onMerge={(other) => { dispatch({ type: 'merge', keepId: p.id, dropId: other.id, dropMrn: other.mrn }); setMerging(false); }} />}
    </div>
  );
}
