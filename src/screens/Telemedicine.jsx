import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { linkProblem } from '../lib/telemed.js';
import { PageHead, NoAccess } from '../components/ui.jsx';

const when = (ms) => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Telemedicine() {
  const { t } = useTranslation();
  const { state, dispatch, user } = useStore();
  const nav = useNavigate();
  const [patientId, setPatientId] = useState(state.patients[0]?.id);
  const [mode, setMode] = useState('video');
  if (!can(user, 'patient.readNames')) return <NoAccess />;
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const canStart = can(user, 'note.write');
  return (
    <div className="pb-24">
      <PageHead title={t('telemedicine')} sub="Make a private link for one patient. The parent joins from their phone by text, voice or video, with no app to install." />
      {canStart ? (
        <form className="mx-5 md:mx-8 mb-6 border border-rule bg-paper-sheet rounded-slip p-5 flex flex-wrap items-end gap-4"
          onSubmit={(e) => { e.preventDefault(); dispatch({ type: 'teleCreate', patientId, mode }); }}>
          <label className="text-sm min-w-[220px] flex-1">Patient<select className="field mt-1" value={patientId} onChange={(e) => setPatientId(e.target.value)}>{state.patients.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.mrn}</option>)}</select></label>
          <fieldset className="text-sm"><legend>Planned as</legend>
            <div className="mt-1 flex">{['text', 'voice', 'video'].map((m) => (
              <label key={m} className="cursor-pointer"><input type="radio" name="mode" className="sr-only peer" checked={mode === m} onChange={() => setMode(m)} />
                <span className="block h-10 leading-10 px-4 border border-rule -ms-px first:ms-0 capitalize peer-checked:bg-ink peer-checked:text-white peer-checked:border-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-pen">{m}</span></label>))}</div>
          </fieldset>
          <button className="btn-pen" disabled={!patientId}>{patientId ? 'إنشاء رابط زيارة' : 'سجّل مريضاً أولاً'}</button>
          <p className="w-full text-xs text-ink-faint">The link works for 24 hours, for this patient only, and stops working when the visit is signed. You can switch between text, voice and video during the visit.</p>
        </form>
      ) : <p className="mx-5 md:mx-8 mb-6 text-sm text-ink-soft">Only clinicians make telemedicine links. You can see today&rsquo;s list.</p>}
      <div className="px-5 md:px-8">
        <table className="w-full text-sm card">
          <thead><tr className="border-b border-rule text-ink-soft"><th className="text-start font-normal px-4 py-2.5">Patient</th><th className="text-start font-normal px-4 py-2.5 hidden md:table-cell">Clinician</th><th className="text-start font-normal px-4 py-2.5 hidden md:table-cell">Made</th><th className="text-start font-normal px-4 py-2.5">Status</th><th className="px-4 py-2.5"><span className="sr-only">Open</span></th></tr></thead>
          <tbody>
            {state.telemed.map((t) => {
              const p = byId[t.patientId], problem = linkProblem(t);
              return (
                <tr key={t.id} className="border-b border-rule last:border-0">
                  <td className="px-4 py-3"><Link className="font-medium hover:text-pen" to={`/patients/${t.patientId}`}>{p?.name}</Link><div className="text-xs text-ink-faint capitalize">{t.mode}</div></td>
                  <td className="px-4 py-3 text-ink-soft hidden md:table-cell">{t.clinician}</td>
                  <td className="px-4 py-3 num text-ink-soft hidden md:table-cell">{when(t.createdAt)}</td>
                  <td className="px-4 py-3">{t.status === 'ended' ? <span className="text-ink-faint">Signed</span> : problem ? <span className="text-triage-priority">Expired</span> : <span className="text-triage-routine">Open</span>}</td>
                  <td className="px-4 py-3 text-end">{t.status !== 'ended' && !problem && canStart && <button className="text-pen font-medium" onClick={() => nav(`/telemedicine/${t.id}`)}>Open visit room</button>}</td>
                </tr>
              );
            })}
            {!state.telemed.length && <tr><td colSpan="5" className="px-4 py-8 text-ink-soft">No telemedicine visits yet. Make a link above to start one.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
