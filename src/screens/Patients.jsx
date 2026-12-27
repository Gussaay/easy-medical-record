import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { ageLabel } from '../lib/growth.js';
import { can } from '../lib/access.js';
import { PageHead, NoAccess, Avatar, Icon } from '../components/ui.jsx';
import { findDuplicates, checkMrn } from '../lib/identity.js';

const norm = (s) => (s || '').toLowerCase().replace(/\s+/g, '');

function Register({ onDone, onCancel, patients }) {
  const { t } = useTranslation();
  const [f, setF] = useState({ name: '', sex: 'female', dob: '', guardian: '', phone: '', allergies: '', nationalId: '' });
  const [quick, setQuick] = useState(false);
  const [override, setOverride] = useState(false);
  const ids = f.nationalId ? [{ type: 'national', value: f.nationalId.trim() }] : [];
  const dups = f.name.length > 3 ? findDuplicates({ name: f.name, dob: f.dob, phone: f.phone, ids }, patients) : [];
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="mx-5 md:mx-8 mb-6 border border-rule bg-paper-sheet rounded-[28px] p-5 grid gap-4 md:grid-cols-3"
      onSubmit={(e) => { e.preventDefault(); if (dups.length && !override) return; const { nationalId, ...rest } = f; onDone({ ...rest, ids, incomplete: quick && (!f.dob || !f.guardian), allergies: f.allergies ? f.allergies.split(',').map((a) => a.trim()).filter(Boolean) : [] }); }}>
      <label className="md:col-span-3 flex items-center gap-2 text-sm border border-dashed border-rule rounded-slip px-3 py-2 cursor-pointer">
        <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--pen))]" checked={quick} onChange={(e) => setQuick(e.target.checked)} />
        <span><b>Quick registration</b> — name and phone now, the rest at the desk later. The record is marked incomplete until it is finished.</span>
      </label>
      <label className="text-sm md:col-span-2">{t('name')}<input required className="field mt-1" value={f.name} onChange={set('name')} /></label>
      <label className="text-sm">Date of birth<input required={!quick} type="date" className="field mt-1" value={f.dob} onChange={set('dob')} max={new Date().toISOString().slice(0, 10)} /></label>
      <fieldset className="text-sm"><legend>{t('sex')}</legend>
        <div className="mt-1 flex gap-2">{['female', 'male'].map((s) => <label key={s} className="flex items-center gap-2 h-10"><input type="radio" name="sex" checked={f.sex === s} onChange={() => setF({ ...f, sex: s })} />{t(s)}</label>)}</div>
      </fieldset>
      <label className="text-sm">{t('guardian')}<input className="field mt-1" value={f.guardian} onChange={set('guardian')} /></label>
      <label className="text-sm">{t('phone')}<input className="field mt-1" inputMode="tel" value={f.phone} onChange={set('phone')} /></label>
      <label className="text-sm">National ID<input className="field mt-1 num" inputMode="numeric" value={f.nationalId} onChange={set('nationalId')} /></label>
      <label className="text-sm md:col-span-2">{t('allergies')}<input className="field mt-1" placeholder="Separate with commas" value={f.allergies} onChange={set('allergies')} /></label>
      {dups.length > 0 && (
        <div role="alert" className="md:col-span-3 border-s-4 border-triage-priority bg-paper px-4 py-3">
          <p className="text-sm font-medium">This child may already be registered</p>
          <ul className="mt-1 text-sm">
            {dups.slice(0, 3).map((d) => <li key={d.patient.id} className="py-1"><Link className="text-pen font-medium" to={`/patients/${d.patient.id}`}>{d.patient.name}</Link> <span className="num text-ink-soft">{d.patient.mrn} · born {d.patient.dob}</span> <span className="text-ink-faint">({d.reasons.join(', ')})</span></li>)}
          </ul>
          <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} />None of these is the same child. Register a new record.</label>
        </div>
      )}
      <div className="flex items-end gap-2"><button className="btn-pen" disabled={dups.length > 0 && !override}>{t('registerPatient')}</button><button type="button" className="btn-line" onClick={onCancel}>{t('cancel')}</button></div>
    </form>
  );
}

export default function Patients() {
  const { t } = useTranslation();
  const { state, dispatch, user } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [params] = useSearchParams();
  const [adding, setAdding] = useState(params.get('new') === '1');
  const inQueue = new Set(state.tickets.filter((x) => x.step !== 'done').map((x) => x.patientId));
  const last = useMemo(() => { const m = {}; for (const e of state.encounters) if (!m[e.patientId] || e.date > m[e.patientId]) m[e.patientId] = e.date; return m; }, [state.encounters]);
  const live = state.patients.filter((p) => !p.mergedInto);
  const mrnState = /^emr/i.test(q.trim()) ? checkMrn(q) : null;
  const rows = live.filter((p) => !q || (p.ids || []).some((x) => x.value && norm(x.value).includes(norm(q))) || norm(p.name).includes(norm(q)) || norm(p.mrn).includes(norm(q)) || norm(p.phone).includes(norm(q)));
  if (!can(user, 'patient.readNames')) return <NoAccess />;

  return (
    <div className="pb-24">
      <PageHead title={t('patients')} sub={`${live.length} مريض مسجل في العيادة`}>
        {can(user, 'patient.register') && <button className="btn-pen" onClick={() => setAdding(true)}>{t('registerPatient')}</button>}
      </PageHead>
      {adding && <Register patients={live} onCancel={() => setAdding(false)} onDone={(p) => { dispatch({ type: 'register', patient: p }); setAdding(false); }} />}
      <div className="px-5 md:px-8">
        <div className="relative max-w-md"><span className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-faint"><Icon name="search" className="h-4 w-4" /></span>
        <input type="search" className="field h-11 ps-9" placeholder={t('searchPatients')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('searchPatients')} /></div>
        {mrnState === 'bad-check' && <p className="text-sm text-triage-priority mt-1">That record number has a typing error: its last digit does not match. Check the card again.</p>}
        <div className="card mt-4 overflow-x-auto"><table className="tbl">
          <thead className="text-ink-soft text-start">
            <tr>
              <th className="text-start font-normal px-4 py-2.5">{t('name')}</th>
              <th className="text-start font-normal px-4 py-2.5 hidden md:table-cell">{t('mrn')}</th>
              <th className="text-start font-normal px-4 py-2.5">{t('age')}</th>
              <th className="text-start font-normal px-4 py-2.5 hidden lg:table-cell">{t('guardian')}</th>
              <th className="text-start font-normal px-4 py-2.5 hidden md:table-cell">{t('lastVisit')}</th>
              <th className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} >
                <td className="px-4 py-3"><Link to={`/patients/${p.id}`} className="flex items-center gap-3"><Avatar name={p.name} size={34} /><span><span className="font-medium hover:text-pen">{p.name}</span>
                  {p.allergies?.length > 0 && <span className="ms-2 badge-red">Allergy</span>}{p.incomplete && <span className="ms-2 badge-amber">Incomplete</span>}<span className="block text-xs text-ink-faint md:hidden num">{p.mrn}</span></span></Link></td>
                <td className="px-4 py-3 num text-ink-soft hidden md:table-cell">{p.mrn}</td>
                <td className="px-4 py-3 num">{ageLabel(p.dob)} <span className="text-ink-faint">{t(p.sex)}</span></td>
                <td className="px-4 py-3 text-ink-soft hidden lg:table-cell">{p.guardian}</td>
                <td className="px-4 py-3 num text-ink-soft hidden md:table-cell">{last[p.id] || '—'}</td>
                <td className="px-4 py-3 text-end">
                  {inQueue.has(p.id) ? <span className="badge-pen">In clinic</span>
                    : can(user, 'queue.checkIn') && <button className="text-pen font-medium" onClick={() => { dispatch({ type: 'checkIn', patientId: p.id, reason: '' }); nav('/flow'); }}>{t('checkIn')}</button>}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="6" className="px-4 py-10 text-center text-ink-soft">{live.length === 0
              ? <span className="block space-y-3"><span className="block text-base font-bold text-ink">لا مرضى بعد — العيادة تبدأ فارغة</span><span className="block text-sm">سجّل أول طفل باسمه وتاريخ ميلاده وولي أمره، وحيظهر هنا وفي سير العيادة والمواعيد.</span><button className="btn-pen" onClick={() => setAdding(true)}>تسجيل أول مريض</button></span>
              : <>لا مريض يطابق «{q}». راجع الإملاء أو سجّله كمريض جديد.</>}</td></tr>}
          </tbody>
        </table></div>
      </div>
    </div>
  );
}
