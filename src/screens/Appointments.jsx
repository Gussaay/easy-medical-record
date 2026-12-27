import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { PageHead, NoAccess } from '../components/ui.jsx';

const hhmm = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export default function Appointments() {
  const { t } = useTranslation();
  const { state, dispatch, user, staff } = useStore();
  const [f, setF] = useState(null);
  if (!can(user, 'patient.readNames')) return <NoAccess />;
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const list = [...state.appointments].sort((a, b) => a.at - b.at);
  const hours = [...new Set(list.map((a) => new Date(a.at).getHours()))];
  const clinicians = staff.filter((s) => s.roles.includes('clinician'));
  return (
    <div className="pb-24">
      <PageHead title={t('appointments')} sub={`${list.length} موعد · ${list.filter((a) => a.status === 'arrived').length} وصلوا`}>
        {can(user, 'appointment.book') && (state.patients.length ? <button className="btn-pen" onClick={() => setF({ patientId: state.patients[0].id, time: '14:00', clinician: clinicians[0]?.name || '', reason: '' })}>حجز موعد</button> : <Link className="btn-pen" to="/patients?new=1">سجّل مريضاً أولاً</Link>)}
      </PageHead>
      {f && (
        <form className="mx-5 md:mx-8 mb-6 border border-rule bg-paper-sheet rounded-slip p-5 grid gap-4 md:grid-cols-4"
          onSubmit={(e) => { e.preventDefault(); const [h, m] = f.time.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); dispatch({ type: 'book', appointment: { patientId: f.patientId, at: d.getTime(), clinician: f.clinician, reason: f.reason } }); setF(null); }}>
          <label className="text-sm">Patient<select className="field mt-1" value={f.patientId} onChange={(e) => setF({ ...f, patientId: e.target.value })}>{state.patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="text-sm">Time<input type="time" className="field mt-1 num" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></label>
          <label className="text-sm">Clinician<select className="field mt-1" value={f.clinician} onChange={(e) => setF({ ...f, clinician: e.target.value })}>{clinicians.map((c) => <option key={c.uid}>{c.name}</option>)}</select></label>
          <label className="text-sm">{t('reason')}<input className="field mt-1" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></label>
          <div className="flex gap-2 md:col-span-4"><button className="btn-pen">Book appointment</button><button type="button" className="btn-line" onClick={() => setF(null)}>{t('cancel')}</button></div>
        </form>
      )}
      <div className="px-5 md:px-8 max-w-3xl">{!list.length && <div className="card p-8 text-center space-y-2"><p className="font-bold">لا مواعيد بعد</p><p className="text-sm text-ink-soft">احجز أول موعد بعد تسجيل المريض، أو شارك رابط الحجز من بوابة المريض.</p></div>}
        {hours.map((h) => (
          <section key={h} className="grid grid-cols-[64px_1fr] border-t border-rule">
            <h2 className="num text-ink-faint text-sm pt-3">{String(h).padStart(2, '0')}:00</h2>
            <ul className="ruled">
              {list.filter((a) => new Date(a.at).getHours() === h).map((a) => (
                <li key={a.id} className="py-3 flex flex-wrap items-baseline gap-x-4">
                  <span className="num w-12">{hhmm(a.at)}</span>
                  <Link to={`/patients/${a.patientId}`} className="font-medium hover:text-pen">{byId[a.patientId]?.name}</Link>
                  <span className="text-sm text-ink-soft">{a.reason}</span>
                  <span className="ms-auto text-sm text-ink-soft">{a.clinician}</span>
                  <span className={`text-xs w-16 text-end ${a.status === 'arrived' ? 'text-triage-routine' : 'text-ink-faint'}`}>{a.status === 'arrived' ? 'Arrived' : 'Booked'}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
