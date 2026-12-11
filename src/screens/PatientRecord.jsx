import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { ageInMonths } from '../lib/growth.js';
import { can } from '../lib/access.js';
import { label, allFields } from '../lib/templateEngine.js';
import VisitForm from '../components/VisitForm.jsx';
import { LevelTag, NoAccess, Card, Drawer, Empty, Field, Icon, fmtDate } from '../components/ui.jsx';
import ped from '../templates/pediatrics.v1.json';
import PatientCard from '../components/PatientCard.jsx';
import { immunizationStatus } from '../lib/immunization.js';
import { runChecks } from '../lib/cds.js';
import { findDuplicates } from '../lib/identity.js';
import { orderLine, isActive } from '../lib/orders.js';
import { VISIT_TYPES, LOCATIONS, WARDS, PROGRAMS } from '../demo/catalog.js';
import Banner from './chart/Banner.jsx';
import PrintSheet, { printSheet, SheetSection } from '../components/PrintSheet.jsx';
import VitalsTab, { VitalTiles, latestVitals } from './chart/Vitals.jsx';
import ConditionsTab, { AllergiesTab } from './chart/Conditions.jsx';
import { OrderBasket, MedicationsTab, ResultsTab } from './chart/Orders.jsx';
import { VisitsTab, ImmunizationsTab, ProgramsTab, NotesTab, AttachmentsTab, AppointmentsTab, recentResults } from './chart/More.jsx';
import { flagBadge } from './chart/common.jsx';
import FoodLaddersTab from './chart/FoodLadders.jsx';
import WellChildTab from './chart/WellChild.jsx';
import VoiceRxTab from './chart/VoiceRx.jsx';
import PackagesTab from './chart/Packages.jsx';
import TimelineTab from './chart/Timeline.jsx';

function MergePanel({ patient, onMerge, onClose, patients }) {
  const dups = findDuplicates(patient, patients);
  const [pick, setPick] = useState(dups[0]?.patient.id || '');
  const [sure, setSure] = useState(false);
  const other = patients.find((p) => p.id === pick);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/30" onClick={onClose}>
      <div className="slidein h-full w-full max-w-md bg-paper-sheet shadow-pop overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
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

// The chart's pages, in the order of OpenMRS 3's patient chart.
const PAGES = [
  ['summary', 'tab_summary', 'home'],
  ['form', 'tab_form', 'form'],
  ['vitals', 'tab_vitals', 'activity'],
  ['conditions', 'tab_conditions', 'heart'],
  ['allergies', 'tab_allergies', 'alert'],
  ['medications', 'tab_medications', 'pill'],
  ['results', 'tab_results', 'flask'],
  ['visits', 'tab_visits', 'calendar'],
  ['immunizations', 'tab_immunizations', 'syringe'],
  ['programs', 'tab_programs', 'program'],
  ['ladders', 'Food ladders · سلالم الطعام', 'heart'],
  ['wellchild', 'Well child · الطفل السليم', 'activity'],
  ['voicerx', 'Voice Rx · روشتة بالصوت', 'pill'],
  ['packages', 'Packages · الباقات', 'calendar'],
  ['timeline', 'Timeline · الخط الزمني', 'activity'],
  ['notes', 'tab_notes', 'note'],
  ['attachments', 'tab_attachments', 'clip'],
  ['appointments', 'tab_appointments', 'calendar'],
];

function Summary({ p, state, go, user }) {
  const { i18n } = useTranslation();
  const conds = state.conditions.filter((c) => c.patientId === p.id && c.status === 'active');
  const meds = state.orders.filter((o) => o.patientId === p.id && o.kind === 'drug' && isActive(o));
  const res = recentResults(state, p.id);
  const imm = immunizationStatus(p, state.encounters).filter((s) => s.status !== 'upcoming');
  const progs = state.enrollments.filter((e) => e.patientId === p.id && !e.completed);
  const last = state.encounters.filter((e) => e.patientId === p.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const notes = state.notes.filter((n) => n.patientId === p.id).sort((a, b) => b.at - a.at).slice(0, 1);
  const More = ({ to, n }) => <button className="text-sm link" onClick={() => go(to)}>{n != null ? `See all (${n})` : 'Open'}</button>;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card title="Vitals" icon="activity" action={<More to="vitals" />}><VitalTiles p={p} list={state.vitals.filter((v) => v.patientId === p.id)} compact /></Card>
      <Card title="Last visit" icon="stethoscope" action={<More to="visits" />}>
        {!last && !notes.length ? <p className="text-sm text-ink-soft">First visit at this clinic.</p> : !last ? notes.map((n) => <div key={n.id} className="text-sm"><div className="text-ink-faint num">{fmtDate(n.at)} · {n.by}</div><span className="badge-pen mt-2">{n.type}</span><p className="mt-2 text-ink-soft">{n.text}</p></div>) : (
          <div className="text-sm"><div className="text-ink-faint num">{last.date} · {last.by}</div>
            <div className="mt-1 font-medium text-[15px]">{(last.values.classification || []).map((c) => optLabel('classification', c, i18n.language)).join(', ') || 'Visit'}</div>
            {last.values.plan && <p className="mt-1 text-ink-soft">{last.values.plan}</p>}
            {notes.map((n) => <p key={n.id} className="mt-3 pt-3 border-t border-rule text-ink-soft"><span className="badge-pen me-2">{n.type}</span>{n.text.slice(0, 160)}{n.text.length > 160 ? '…' : ''}</p>)}
          </div>
        )}
      </Card>
      <Card title="Conditions" icon="heart" pad={false} action={<More to="conditions" n={conds.length} />}>
        {!conds.length ? <p className="px-5 py-4 text-sm text-ink-soft">No active conditions.</p> : <ul className="divide-y divide-rule">{conds.map((c) => <li key={c.id} className="px-5 py-2.5 text-sm flex justify-between gap-3"><span className="font-medium">{c.name}</span><span className="text-ink-faint num">{c.code} · since {c.onset}</span></li>)}</ul>}
      </Card>
      <Card title="Active medications" icon="pill" pad={false} action={<More to="medications" n={meds.length} />}>
        {!meds.length ? <p className="px-5 py-4 text-sm text-ink-soft">No active medications.</p> : <ul className="divide-y divide-rule">{meds.slice(0, 5).map((o) => <li key={o.id} className="px-5 py-2.5 text-sm">{orderLine(o)}</li>)}</ul>}
      </Card>
      <Card title="Recent results" icon="flask" pad={false} action={<More to="results" />}>
        {!res.length ? <p className="px-5 py-4 text-sm text-ink-soft">No lab results.</p> : <ul className="divide-y divide-rule">{res.map(({ r, t, flags }) => <li key={r.id} className="px-5 py-2.5 text-sm flex items-center gap-3"><span className="flex-1"><span className="font-medium">{t?.name}</span><span className="block text-xs text-ink-faint num">{fmtDate(r.at)} · {t?.analytes.map((a) => `${a.name} ${r.values[a.id] ?? '—'}`).join(', ')}</span></span>{flags.length ? flagBadge(flags[0].flag) : <span className="badge-green">Normal</span>}</li>)}</ul>}
      </Card>
      <Card title="Immunizations" icon="syringe" pad={false} action={<More to="immunizations" />}>
        {!imm.length ? <p className="px-5 py-4 text-sm text-triage-routine">Up to date for age.</p> : <ul className="divide-y divide-rule">{imm.map((s) => <li key={s.vaccine} className="px-5 py-2.5 text-sm flex justify-between"><span>{s.label}</span><span className={s.status === 'overdue' ? 'badge-red' : 'badge-amber'}>{s.status === 'overdue' ? 'Overdue' : 'Due now'}</span></li>)}</ul>}
      </Card>
      {progs.length > 0 && <Card title="Programmes" icon="program" pad={false} action={<More to="programs" />}><ul className="divide-y divide-rule">{progs.map((e) => <li key={e.id} className="px-5 py-2.5 text-sm flex justify-between gap-3"><span>{PROGRAMS.find((g) => g.id === e.programId)?.name}</span><span className="badge-pen">{e.state}</span></li>)}</ul></Card>}
    </div>
  );
}

function StartVisit({ p, state, onClose, onStart }) {
  const [type, setType] = useState('opd');
  const [loc, setLoc] = useState(state.locationId);
  return (
    <Drawer title="Start a visit" sub={p.name} onClose={onClose} footer={<><button className="btn-pen" onClick={() => onStart(type, loc)}>Start visit</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <fieldset><legend className="text-sm text-ink-soft">Visit type</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">{VISIT_TYPES.map((v) => <label key={v.id} className={`rounded-lg border px-4 py-3 cursor-pointer text-sm ${type === v.id ? 'border-pen bg-pen-wash text-pen font-medium' : 'border-rule hover:border-ink-faint/50'}`}><input type="radio" className="sr-only" checked={type === v.id} onChange={() => setType(v.id)} />{v.name}</label>)}</div>
      </fieldset>
      <div className="mt-5"><Field label="Location"><select className="field" value={loc} onChange={(e) => setLoc(e.target.value)}>{LOCATIONS.filter((l) => l.tags.includes('visit') || l.tags.includes('ward')).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field></div>
    </Drawer>
  );
}

function AddToList({ p, state, onClose, dispatch }) {
  const [name, setName] = useState('');
  const mine = state.lists.filter((l) => l.owner === state.userId || l.shared);
  return (
    <Drawer title="Add to a patient list" sub={p.name} onClose={onClose}>
      <ul className="card divide-y divide-rule">
        {mine.map((l) => { const inIt = l.patientIds.includes(p.id); return (
          <li key={l.id} className="px-4 py-3 flex items-center gap-3 text-sm"><span className="flex-1"><span className="font-medium">{l.name}</span><span className="block text-xs text-ink-faint">{l.patientIds.length} patients{l.shared ? ' · shared' : ''}</span></span>
            {inIt ? <button className="text-sm text-ink-soft hover:text-triage-emergency" onClick={() => dispatch({ type: 'removeFromList', listId: l.id, patientId: p.id })}>Remove</button> : <button className="btn-line btn-sm" onClick={() => dispatch({ type: 'addToList', listId: l.id, patientId: p.id })}>Add</button>}
          </li>
        ); })}
      </ul>
      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; dispatch({ type: 'createList', list: { name: name.trim(), patientIds: [p.id] } }); setName(''); }}>
        <input className="field" placeholder="New list name" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn-pen">Create</button>
      </form>
    </Drawer>
  );
}

function ReferralPanel({ p, onClose, onPrint }) {
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [urgency, setUrgency] = useState('routine');
  return (
    <Drawer title="Referral letter" sub={p.name} onClose={onClose} footer={<><button className="btn-pen" disabled={!to.trim() || !reason.trim()} onClick={() => onPrint({ to: to.trim(), reason: reason.trim(), urgency })}>Print the letter</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <div className="space-y-4">
        <Field label="Referred to"><input className="field" value={to} onChange={(e) => setTo(e.target.value)} placeholder="e.g. Children’s Hospital — cardiology" /></Field>
        <Field label="Reason"><textarea rows="3" className="field h-auto py-2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What the receiving team needs to know and do" /></Field>
        <Field label="Urgency"><select className="field" value={urgency} onChange={(e) => setUrgency(e.target.value)}><option value="routine">Routine</option><option value="urgent">Urgent</option></select></Field>
        <p className="text-sm text-ink-soft">The letter carries the child’s active conditions, allergies and current medications from the record.</p>
      </div>
    </Drawer>
  );
}

function RequestAdmission({ p, onClose, onSave }) {
  const [wardId, setWard] = useState(WARDS[0].id);
  const [reason, setReason] = useState('');
  return (
    <Drawer title="Request admission" sub={p.name} onClose={onClose} footer={<><button className="btn-pen" disabled={!reason.trim()} onClick={() => onSave(wardId, reason)}>Send to the ward</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <div className="space-y-4">
        <Field label="Ward"><select className="field" value={wardId} onChange={(e) => setWard(e.target.value)}>{WARDS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
        <Field label="Reason"><textarea rows="3" className="field h-auto py-2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. severe pneumonia, needs oxygen" /></Field>
        <p className="text-sm text-ink-soft">The ward nurse sees this request and picks a bed.</p>
      </div>
    </Drawer>
  );
}

export default function PatientRecord() {
  const { id, tab: tabParam } = useParams();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { state, dispatch, user, facility } = useStore();
  const p = state.patients.find((x) => x.id === id);
  const [justSigned, setJustSigned] = useState(false);
  const [sheet, setSheet] = useState(null); // card | merge | visit | list | admit | referral
  const [referral, setReferral] = useState(null);
  const [summaryPrint, setSummaryPrint] = useState(false);
  const [basket, setBasket] = useState([]);
  const [basketOpen, setBasketOpen] = useState(null);
  useEffect(() => { if (p) dispatch({ type: 'viewPatient', patientId: p.id }); }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setBasket([]); }, [id]);
  const ticket = state.tickets.find((x) => x.patientId === id && x.step !== 'done');
  const visit = state.visits.find((v) => v.patientId === id && !v.end);
  if (p?.mergedInto) { const k = state.patients.find((x) => x.id === p.mergedInto); return <p className="p-8">This record ({p.mrn}) was merged into <Link className="link" to={`/patients/${k?.id}`}>{k?.name} ({k?.mrn})</Link>.</p>; }
  if (!p) return <p className="p-8">No patient with this link. <Link className="link" to="/patients">Back to patients</Link></p>;
  if (!can(user, 'patient.readNames', { facilityId: p.facilityId })) return <NoAccess />;
  const clinical = can(user, 'patient.read', { facilityId: p.facilityId });
  const tab = params.get('visit') === '1' ? 'form' : tabParam || 'summary';
  const go = (to) => { setParams({}); nav(`/patients/${p.id}${to === 'summary' ? '' : `/${to}`}`); };
  const ctx = { ageMonths: ageInMonths(p.dob), sex: p.sex };
  const canWrite = can(user, 'note.write', { facilityId: p.facilityId });
  const props = { p, state, user, dispatch, openBasket: (mode) => setBasketOpen(mode) };
  const actions = {
    startVisit: () => setSheet('visit'),
    menu: [
      ['Patient card with QR', () => setSheet('card'), 'user'],
      ['Print chart summary', () => { setSummaryPrint(true); printSheet(); }, 'note'],
      canWrite && ['Referral letter', () => setSheet('referral'), 'clip'],
      can(user, 'list.manage') && ['Add to a patient list', () => setSheet('list'), 'list'],
      can(user, 'order.write') && ['Order basket', () => setBasketOpen('basket'), 'pill'],
      can(user, 'ward.admit') && !state.admissions.some((a) => a.patientId === p.id && ['requested', 'admitted'].includes(a.status)) && ['Request admission', () => setSheet('admit'), 'bed'],
      canWrite && ['Start telemedicine visit', () => { dispatch({ type: 'teleCreate', patientId: p.id, mode: 'video' }); nav('/telemedicine'); }, 'video'],
      can(user, 'appointment.book') && ['Book appointment', () => nav('/appointments'), 'calendar'],
      can(user, 'patient.merge') && ['Merge a duplicate record', () => setSheet('merge'), 'patients'],
    ],
  };
  const count = {
    conditions: state.conditions.filter((c) => c.patientId === p.id && c.status === 'active').length,
    allergies: (p.allergies || []).length,
    medications: state.orders.filter((o) => o.patientId === p.id && o.kind === 'drug' && isActive(o)).length,
    results: state.results.filter((r) => r.patientId === p.id).length,
    notes: state.notes.filter((n) => n.patientId === p.id).length,
    attachments: state.attachments.filter((f) => f.patientId === p.id && !f.voided).length,
  };
  const pages = PAGES.filter(([k]) => clinical || ['summary', 'visits', 'appointments'].includes(k));

  return (
    <div className="pb-24">
      <Banner p={p} state={state} user={user} dispatch={dispatch} actions={actions} visit={visit} />
      <div className="px-5 md:px-8 pt-6 grid lg:grid-cols-[208px_1fr] gap-6">
        <nav aria-label="Patient chart" className="lg:sticky lg:top-[150px] self-start -mx-5 px-5 lg:mx-0 lg:px-0 overflow-x-auto">
          <ul className="flex lg:flex-col gap-1 lg:gap-0.5 pb-2 lg:pb-0 border-b lg:border-0 border-rule">
            {pages.map(([k, l, icon]) => (
              <li key={k}><button onClick={() => go(k)} className={`flex items-center gap-2.5 whitespace-nowrap w-full rounded-lg px-3 h-9 text-sm ${tab === k ? 'bg-pen-wash text-pen font-medium' : 'text-ink-soft hover:bg-paper-grid hover:text-ink'}`}>
                <Icon name={icon} className="h-4 w-4" /><span className="flex-1 text-start">{t(l)}</span>{count[k] ? <span className="num text-xs opacity-70">{count[k]}</span> : null}
              </button></li>
            ))}
          </ul>
          {basket.length > 0 && <button className="mt-3 w-full btn-line justify-between" onClick={() => setBasketOpen('basket')}><span className="flex items-center gap-2"><Icon name="pill" className="h-4 w-4" />Order basket</span><span className="badge-pen">{basket.length}</span></button>}
        </nav>
        <main className="min-w-0 rise" key={tab}>
          {justSigned && <p role="status" className="mb-4 rounded-lg bg-tint-routine text-triage-routine text-sm px-4 py-3">Visit signed and added to the record.</p>}
          {tab === 'summary' && <Summary p={p} state={state} user={user} go={go} />}
          {tab === 'form' && (canWrite ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="text-lg font-medium">{label(ped.title, lang)} <span className="text-ink-faint text-sm font-normal">template v{ped.version}</span></h2>
                {ticket && <LevelTag ticket={ticket} />}
              </div>
              {/* One-screen consult: allergies and the latest vitals stay in
                  view while the form is written, no tab-hopping. */}
              <div className="card px-4 py-3 mb-4">
                {p.allergies?.length > 0 && <p className="text-sm mb-2"><span className="text-ink-faint">Allergies</span> <span className="text-triage-emergency font-medium">{p.allergies.join(', ')}</span></p>}
                <VitalTiles p={p} list={state.vitals.filter((v) => v.patientId === p.id)} compact />
              </div>
              <VisitForm template={ped} patient={p} ctx={ctx} canSign={can(user, 'note.sign')} getChecks={(values) => runChecks({ template: ped, values, patient: p, encounters: state.encounters })}
                initial={ticket?.triage ? { ...Object.fromEntries(Object.entries(ticket.triage.vitals || {}).map(([k, v]) => [k, String(v)])), ...(ticket.triage.dangerSigns?.length ? { danger_signs: ticket.triage.dangerSigns } : {}) } : {}}
                onSign={(values, flags) => { if (!visit) dispatch({ type: 'startVisit', patientId: p.id }); dispatch({ type: 'signEncounter', patientId: p.id, values, flags }); setJustSigned(true); go('summary'); }} />
            </>
          ) : <Card><Empty icon="form" title="Visit forms are written by clinicians">{t('clinicianOnly')}</Empty></Card>)}
          {tab === 'vitals' && <VitalsTab {...props} />}
          {tab === 'conditions' && <ConditionsTab {...props} />}
          {tab === 'allergies' && <AllergiesTab {...props} />}
          {tab === 'medications' && <MedicationsTab {...props} />}
          {tab === 'results' && <ResultsTab {...props} />}
          {tab === 'visits' && <VisitsTab {...props} />}
          {tab === 'immunizations' && <ImmunizationsTab {...props} />}
          {tab === 'programs' && <ProgramsTab {...props} />}
          {tab === 'ladders' && <FoodLaddersTab {...props} />}
          {tab === 'wellchild' && <WellChildTab {...props} />}
          {tab === 'voicerx' && <VoiceRxTab {...props} />}
          {tab === 'packages' && <PackagesTab {...props} />}
          {tab === 'timeline' && <TimelineTab {...props} />}
          {tab === 'notes' && <NotesTab {...props} />}
          {tab === 'attachments' && <AttachmentsTab {...props} />}
          {tab === 'appointments' && <AppointmentsTab {...props} />}
        </main>
      </div>
      {basketOpen && <OrderBasket p={p} state={state} basket={basket} setBasket={setBasket} start={basketOpen} onClose={() => setBasketOpen(null)} onSign={() => { if (!visit) dispatch({ type: 'startVisit', patientId: p.id }); dispatch({ type: 'placeOrders', patientId: p.id, orders: basket }); setBasket([]); setBasketOpen(null); }} />}
      {sheet === 'card' && <PatientCard patient={p} facility={facility} onClose={() => setSheet(null)} />}
      {sheet === 'merge' && <MergePanel patient={p} patients={state.patients} onClose={() => setSheet(null)} onMerge={(other) => { dispatch({ type: 'merge', keepId: p.id, dropId: other.id, dropMrn: other.mrn }); setSheet(null); }} />}
      {sheet === 'visit' && <StartVisit p={p} state={state} onClose={() => setSheet(null)} onStart={(visitType, locationId) => { dispatch({ type: 'startVisit', patientId: p.id, visitType, locationId }); setSheet(null); }} />}
      {sheet === 'list' && <AddToList p={p} state={state} dispatch={dispatch} onClose={() => setSheet(null)} />}
      {sheet === 'admit' && <RequestAdmission p={p} onClose={() => setSheet(null)} onSave={(wardId, reason) => { dispatch({ type: 'requestAdmission', patientId: p.id, wardId, reason }); setSheet(null); }} />}
      {sheet === 'referral' && <ReferralPanel p={p} onClose={() => setSheet(null)} onPrint={(d) => { setReferral(d); setSheet(null); printSheet(); }} />}
      {summaryPrint && (
        <PrintSheet title="Chart summary" patient={p} facilityName={facility.name}>
          <SheetSection title="Conditions">
            {state.conditions.filter((c) => c.patientId === p.id && c.status === 'active').map((c) => <p key={c.id}>{c.name} ({c.code}) · since {c.onset}</p>)}
            {!state.conditions.some((c) => c.patientId === p.id && c.status === 'active') && <p>None recorded.</p>}
          </SheetSection>
          <SheetSection title="Allergies"><p>{p.allergies?.length ? p.allergies.join(', ') : 'No known allergies'}</p></SheetSection>
          <SheetSection title="Latest vitals">
            <p>{(() => { const last = latestVitals(state.vitals.filter((v) => v.patientId === p.id)); const parts = [['temp', '°C'], ['hr', '/min'], ['rr', '/min'], ['spo2', '% SpO₂'], ['weight', 'kg'], ['height', 'cm'], ['muac', 'mm MUAC'], ['head', 'cm head']].filter(([k]) => last[k]).map(([k, u]) => `${k === 'head' ? 'Head' : k[0].toUpperCase() + k.slice(1)} ${last[k].value} ${u}`); return parts.length ? parts.join(' · ') : 'None recorded.'; })()}</p>
          </SheetSection>
          <SheetSection title="Active medications">
            {state.orders.filter((o) => o.patientId === p.id && o.kind === 'drug' && isActive(o)).map((o) => <p key={o.id}>{orderLine(o)}</p>)}
            {!state.orders.some((o) => o.patientId === p.id && o.kind === 'drug' && isActive(o)) && <p>None.</p>}
          </SheetSection>
          <SheetSection title="Immunizations">
            <p>{immunizationStatus(p, state.encounters).filter((s) => s.status !== 'upcoming').map((s) => `${s.label}: ${s.status}`).join(' · ') || 'Up to date for age.'}</p>
          </SheetSection>
          <SheetSection title="Recent visits">
            {state.encounters.filter((e) => e.patientId === p.id).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3).map((e) => <p key={e.id}>{e.date} · {(e.values.classification || []).join(', ') || 'Visit'} · {e.by}{e.values.plan ? ` — ${e.values.plan}` : ''}</p>)}
          </SheetSection>
        </PrintSheet>
      )}
      {referral && (
        <PrintSheet title="Referral letter" patient={p} facilityName={facility.name} foot={`Referred by ${user.name}, ${facility.name}. Printed from Easy Medical Record.`}>
          <p>To: <b>{referral.to}</b></p>
          <p style={{ marginTop: '6pt' }}>Dear colleagues,</p>
          <p style={{ marginTop: '4pt' }}>Please see this child, referred {referral.urgency === 'urgent' ? <b>urgently</b> : 'from our clinic'} {referral.urgency === 'urgent' ? 'from our clinic' : 'for assessment and management'}.</p>
          <SheetSection title="Reason for referral"><p>{referral.reason}</p></SheetSection>
          <SheetSection title="Active conditions">
            {state.conditions.filter((c) => c.patientId === p.id && c.status === 'active').map((c) => <p key={c.id}>{c.name} ({c.code})</p>)}
            {!state.conditions.some((c) => c.patientId === p.id && c.status === 'active') && <p>None recorded.</p>}
          </SheetSection>
          <SheetSection title="Allergies"><p>{p.allergies?.length ? p.allergies.join(', ') : 'No known allergies'}</p></SheetSection>
          <SheetSection title="Current medications">
            {state.orders.filter((o) => o.patientId === p.id && o.kind === 'drug' && isActive(o)).map((o) => <p key={o.id}>{orderLine(o)}</p>)}
            {!state.orders.some((o) => o.patientId === p.id && o.kind === 'drug' && isActive(o)) && <p>None.</p>}
          </SheetSection>
          <p style={{ marginTop: '12pt' }}>Thank you for seeing this child. Please send your findings back with the family.</p>
          <p style={{ marginTop: '10pt' }}>{user.name}</p>
        </PrintSheet>
      )}
    </div>
  );
}
