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
  useEffect(() => { if (p) dispatch({ type: 'viewPatient', patientId: p.id }); }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const visits = useMemo(() => state.encounters.filter((e) => e.patientId === id).sort((a, b) => (a.date < b.date ? 1 : -1)), [state.encounters, id]);
  const ticket = state.tickets.find((x) => x.patientId === id && x.step !== 'done');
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
              <VisitForm template={ped} patient={p} ctx={ctx} canSign={can(user, 'note.sign')}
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
    </div>
  );
}
