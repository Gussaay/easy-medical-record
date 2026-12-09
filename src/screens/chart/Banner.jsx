import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ageLabel } from '../../lib/growth.js';
import { can } from '../../lib/access.js';
import { immunizationStatus } from '../../lib/immunization.js';
import { PROGRAMS, VISIT_TYPES } from '../../demo/catalog.js';
import { Avatar, Drawer, Field, Icon, fmtDate, since } from '../../components/ui.jsx';

function CompleteRecord({ p, onClose, onSave }) {
  const [f, setF] = useState({ name: p.name || '', dob: p.dob || '', guardian: p.guardian || '', phone: p.phone || '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Drawer title="Complete the record" sub={p.mrn} onClose={onClose} footer={<><button className="btn-pen" disabled={!f.name.trim() || !f.dob} onClick={() => onSave({ ...f, incomplete: !(f.dob && f.guardian.trim()) })}>Save details</button><button className="btn-line" onClick={onClose}>Later</button></>}>
      <div className="space-y-4">
        <Field label="Name"><input className="field" value={f.name} onChange={set('name')} /></Field>
        <Field label="Date of birth"><input type="date" className="field" value={f.dob} onChange={set('dob')} max={new Date().toISOString().slice(0, 10)} /></Field>
        <Field label="Guardian"><input className="field" value={f.guardian} onChange={set('guardian')} /></Field>
        <Field label="Phone"><input className="field" inputMode="tel" value={f.phone} onChange={set('phone')} /></Field>
      </div>
    </Drawer>
  );
}
import GrowthSpark from '../../components/GrowthSpark.jsx';

/** Patient flags, worked out from the record: OpenMRS shows these as chips on the banner. */
export function patientFlags(p, state) {
  const out = [];
  if (p.allergies?.length) out.push({ tone: 'red', text: `Allergy: ${p.allergies.join(', ')}` });
  const ad = state.admissions.find((a) => a.patientId === p.id && a.status === 'admitted');
  if (ad) out.push({ tone: 'pen', text: `Admitted, bed ${ad.bed}` });
  const late = immunizationStatus(p, state.encounters).filter((s) => s.status === 'overdue').length;
  if (late) out.push({ tone: 'amber', text: `${late} vaccine${late > 1 ? 's' : ''} overdue` });
  for (const e of state.enrollments.filter((x) => x.patientId === p.id && !x.completed)) out.push({ tone: 'gray', text: PROGRAMS.find((g) => g.id === e.programId)?.name.split(' (')[0] });
  const crit = state.alerts.filter((a) => a.patientId === p.id && a.status === 'new').length;
  if (crit) out.push({ tone: 'red', text: `${crit} open alert${crit > 1 ? 's' : ''}` });
  return out;
}

const TONE = { red: 'badge-red', amber: 'badge-amber', pen: 'badge-pen', gray: 'badge-gray', green: 'badge-green' };

function Menu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => { const c = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }; document.addEventListener('mousedown', c); return () => document.removeEventListener('mousedown', c); }, []);
  return (
    <div className="relative" ref={ref}>
      <button className="btn-line w-full" onClick={() => setOpen((o) => !o)} aria-expanded={open}>Actions<Icon name="chevron" className="h-4 w-4 rotate-90" /></button>
      {open && (
        <div className="rise absolute end-0 mt-2 w-60 card shadow-pop p-1.5 z-40">
          {items.filter(Boolean).map(([labelText, fn, icon]) => (
            <button key={labelText} onClick={() => { setOpen(false); fn(); }} className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-start hover:bg-paper-grid"><Icon name={icon} className="h-4 w-4 text-ink-faint" />{labelText}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Banner({ p, state, user, dispatch, actions, visit }) {
  const { t } = useTranslation();
  const [completing, setCompleting] = useState(false);
  const flags = patientFlags(p, state);
  const nid = (p.ids || []).find((x) => x.type === 'national');
  const canVisit = can(user, 'visit.manage');
  return (
    <header className="sticky top-14 z-20 bg-paper-sheet/95 backdrop-blur border-b border-rule">
      <div className="px-4 md:px-8 py-3 md:py-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <span className="hidden sm:inline-flex"><Avatar name={p.name} size={52} /></span>
        <div className="min-w-0 flex-1 basis-[260px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-[21px] font-medium leading-tight tracking-tight">{p.name}</h1>
            {visit && <span className={visit.type === 'emergency' ? 'badge-red' : 'badge-green'}><span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />Active {VISIT_TYPES.find((v) => v.id === visit.type)?.name.toLowerCase()} visit · {since(visit.start)}</span>}
          </div>
          <p className="text-[13px] text-ink-soft num mt-0.5 flex flex-wrap gap-x-3" dir="ltr" style={{ textAlign: 'start' }}>
            <span>{t(p.sex)}</span><span>{ageLabel(p.dob)}</span><span>Born {fmtDate(new Date(p.dob).getTime())}</span><span>{p.mrn}</span>{nid && <span>National ID {nid.value}</span>}<span className="hidden xl:inline">{p.guardian}</span>
          </p>
          {flags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{flags.map((f) => <span key={f.text} className={TONE[f.tone]}>{f.text}</span>)}</div>}
        </div>
        <div className="hidden md:block"><GrowthSpark patient={p} width={180} height={48} /></div>
        <div className="flex items-center gap-2 w-full sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
          {canVisit && (visit
            ? <button className="btn-line" onClick={() => dispatch({ type: 'endVisit', visitId: visit.id, patientId: p.id })}>End visit</button>
            : <button className="btn-pen" onClick={actions.startVisit}><Icon name="plus" className="h-4 w-4" />Start visit</button>)}
          <Menu items={actions.menu} />
        </div>
      </div>
      {p.incomplete && (
        <div className="bg-tint-priority text-triage-priority px-4 md:px-8 py-2 text-sm flex flex-wrap items-center gap-3">
          <span className="flex-1">Quick-registered record, still incomplete{!p.dob ? ' — date of birth missing' : ''}{!p.guardian ? ' — guardian missing' : ''}.</span>
          {can(user, 'patient.register') && <button className="font-medium underline" onClick={() => setCompleting(true)}>Complete the record</button>}
        </div>
      )}
      {completing && <CompleteRecord p={p} onClose={() => setCompleting(false)} onSave={(patch) => { dispatch({ type: 'updatePatient', id: p.id, patch }); setCompleting(false); }} />}
    </header>
  );
}
