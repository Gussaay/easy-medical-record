import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { WARDS } from '../demo/catalog.js';
import { bedMap, occupancy, daysIn } from '../lib/wards.js';
import { ageLabel } from '../lib/growth.js';
import { PageHead, NoAccess, Avatar, Drawer, Field, Icon, Empty, Tabs, since, fmtDate } from '../components/ui.jsx';
import { latestVitals } from './chart/Vitals.jsx';

// The ward app: beds as a floor plan, admission requests, transfers and
// discharge, the way OpenMRS 3's ward app works.
export default function Wards() {
  const { t } = useTranslation();
  const { state, dispatch, user } = useStore();
  const [wardId, setWardId] = useState(WARDS[0].id);
  const [assign, setAssign] = useState(null); // { admission, mode: 'admit' | 'move' }
  const [discharging, setDischarging] = useState(null);
  if (!can(user, 'ward.manage') && !can(user, 'ward.admit')) return <NoAccess />;
  const manage = can(user, 'ward.manage') || can(user, 'ward.admit');
  const ward = WARDS.find((w) => w.id === wardId);
  const beds = bedMap(ward, state.admissions);
  const occ = occupancy(ward, state.admissions);
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const requests = state.admissions.filter((a) => a.status === 'requested');
  const discharged = state.admissions.filter((a) => a.status === 'discharged' && a.wardId === wardId).sort((a, b) => b.dischargedAt - a.dischargedAt);

  return (
    <div className="pb-24">
      <PageHead eyebrow="Inpatient" title={t('wards')} sub={`${occ.used} of ${occ.total} beds in use · ${requests.length} waiting for a bed`} />
      <div className="px-5 md:px-8">
        <Tabs value={wardId} onChange={setWardId} tabs={WARDS.map((w) => [w.id, w.name, occupancy(w, state.admissions).used])} />
      </div>
      <div className="px-5 md:px-8 mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div>
          <div className="flex items-center gap-3 mb-3 text-sm text-ink-soft">
            <div className="flex-1 h-2 rounded-full bg-paper-grid overflow-hidden"><div className="h-full bg-pen rounded-full" style={{ width: `${occ.pct}%` }} /></div>
            <span className="num">{occ.pct}% full</span>
          </div>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3">
            {ward.beds.map((b) => {
              const a = beds[b];
              const p = a && byId[a.patientId];
              if (!a) return (
                <div key={b} className="rounded-xl border border-dashed border-rule p-4 min-h-[128px] flex flex-col">
                  <div className="flex justify-between"><span className="num font-medium text-ink-soft">Bed {b}</span><span className="badge-green">Free</span></div>
                  <div className="mt-auto text-sm text-ink-faint">Empty</div>
                </div>
              );
              const v = latestVitals(state.vitals.filter((x) => x.patientId === p.id));
              const warn = (v.spo2 && v.spo2.value < 92) || (v.temp && v.temp.value >= 38.5);
              return (
                <div key={b} className="card p-4 min-h-[128px]">
                  <div className="flex justify-between items-start gap-2"><span className="num font-medium">Bed {b}</span><span className="badge-gray num">Day {daysIn(a)}</span></div>
                  <Link to={`/patients/${p.id}`} className="mt-2 flex items-center gap-2.5"><Avatar name={p.name} size={34} /><span className="min-w-0"><span className="block font-medium truncate hover:text-pen">{p.name}</span><span className="block text-xs text-ink-faint">{ageLabel(p.dob)} · {p.mrn}</span></span></Link>
                  <p className="text-xs text-ink-soft mt-2 line-clamp-2">{a.reason}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] num">
                    {v.temp && <span className={v.temp.value >= 38.5 ? 'badge-amber' : 'badge-gray'}>{v.temp.value}°C</span>}
                    {v.spo2 && <span className={v.spo2.value < 92 ? 'badge-red' : 'badge-gray'}>SpO₂ {v.spo2.value}%</span>}
                    {p.allergies?.length > 0 && <span className="badge-red">Allergy</span>}
                    {warn && <span className="badge-amber">Review</span>}
                  </div>
                  {manage && <div className="mt-3 flex gap-3 text-sm"><button className="link" onClick={() => setAssign({ admission: a, mode: 'move' })}>Move</button><button className="link" onClick={() => setDischarging(a)}>Discharge</button></div>}
                </div>
              );
            })}
          </div>
        </div>
        <aside className="space-y-6">
          <section className="card">
            <div className="card-head"><h2 className="card-title">Admission requests</h2><span className="num text-sm text-ink-faint">{requests.length}</span></div>
            {!requests.length ? <Empty icon="bed">No one is waiting for a bed.</Empty> : (
              <ul className="divide-y divide-rule">
                {requests.map((a) => { const p = byId[a.patientId]; return (
                  <li key={a.id} className="px-5 py-3.5">
                    <Link to={`/patients/${p.id}`} className="font-medium hover:text-pen">{p.name}</Link>
                    <div className="text-xs text-ink-faint">{ageLabel(p.dob)} · {WARDS.find((w) => w.id === a.wardId)?.name} · asked {since(a.requestedAt)} ago by {a.by}</div>
                    <p className="text-sm text-ink-soft mt-1">{a.reason}</p>
                    {manage && <div className="mt-2 flex gap-2"><button className="btn-pen btn-sm" onClick={() => { setWardId(a.wardId); setAssign({ admission: a, mode: 'admit' }); }}>Admit to a bed</button><button className="btn-ghost btn-sm" onClick={() => dispatch({ type: 'cancelAdmission', id: a.id })}>Cancel</button></div>}
                  </li>
                ); })}
              </ul>
            )}
          </section>
          <section className="card">
            <div className="card-head"><h2 className="card-title">Recently discharged</h2></div>
            {!discharged.length ? <p className="px-5 py-4 text-sm text-ink-faint">None yet.</p> : <ul className="divide-y divide-rule">{discharged.slice(0, 6).map((a) => <li key={a.id} className="px-5 py-2.5 text-sm"><Link className="font-medium hover:text-pen" to={`/patients/${a.patientId}`}>{byId[a.patientId]?.name}</Link><span className="block text-xs text-ink-faint">{fmtDate(a.dischargedAt)} · {a.outcome} · {daysIn({ admittedAt: a.admittedAt }, a.dischargedAt)} days</span></li>)}</ul>}
          </section>
        </aside>
      </div>
      {assign && <BedPicker state={state} admission={assign.admission} mode={assign.mode} patient={byId[assign.admission.patientId]} onClose={() => setAssign(null)}
        onPick={(w, bed) => { dispatch(assign.mode === 'admit' ? { type: 'admit', id: assign.admission.id, bed, wardId: w } : { type: 'transferBed', id: assign.admission.id, bed, wardId: w }); setAssign(null); setWardId(w); }} />}
      {discharging && <Discharge a={discharging} p={byId[discharging.patientId]} onClose={() => setDischarging(null)} onSave={(outcome, summary) => { dispatch({ type: 'discharge', id: discharging.id, outcome, summary }); setDischarging(null); }} />}
    </div>
  );
}

function BedPicker({ state, admission, mode, patient, onClose, onPick }) {
  const [w, setW] = useState(admission.wardId || WARDS[0].id);
  const ward = WARDS.find((x) => x.id === w);
  const beds = bedMap(ward, state.admissions);
  return (
    <Drawer title={mode === 'admit' ? 'Admit to a bed' : 'Move to another bed'} sub={patient.name} onClose={onClose}>
      <Field label="Ward"><select className="field" value={w} onChange={(e) => setW(e.target.value)}>{WARDS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
      <div className="mt-5 grid grid-cols-3 gap-2">
        {ward.beds.map((b) => { const taken = beds[b]; return (
          <button key={b} disabled={Boolean(taken)} onClick={() => onPick(w, b)} className={`rounded-lg border h-16 text-sm num ${taken ? 'border-rule bg-paper-grid text-ink-faint cursor-not-allowed' : 'border-rule hover:border-pen hover:bg-pen-wash hover:text-pen font-medium'}`}>
            {b}<span className="block text-[11px] font-normal">{taken ? 'In use' : 'Free'}</span>
          </button>
        ); })}
      </div>
    </Drawer>
  );
}

function Discharge({ a, p, onClose, onSave }) {
  const [outcome, setOutcome] = useState('Discharged home');
  const [summary, setSummary] = useState('');
  return (
    <Drawer title="Discharge" sub={`${p.name} · bed ${a.bed} · day ${daysIn(a)}`} onClose={onClose} width="max-w-xl" footer={<><button className="btn-pen" onClick={() => onSave(outcome, summary)}>Discharge</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <div className="space-y-4">
        <Field label="Outcome"><select className="field" value={outcome} onChange={(e) => setOutcome(e.target.value)}>{['Discharged home', 'Referred to another facility', 'Left against advice', 'Died'].map((o) => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Discharge summary" hint="Saved to the record as a note. The visit closes."><textarea rows="8" className="field h-auto py-2" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Diagnosis, treatment given, condition at discharge, medicines to continue, follow-up" /></Field>
        <p className="text-sm text-ink-soft flex items-center gap-2"><Icon name="calendar" className="h-4 w-4" />Book the follow-up from Appointments after discharge.</p>
      </div>
    </Drawer>
  );
}
