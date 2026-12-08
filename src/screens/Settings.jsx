import React from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { ROLES, ROLE_ACTIONS } from '../lib/access.js';
import { validateTemplate, allFields, label } from '../lib/templateEngine.js';
import { PageHead } from '../components/ui.jsx';
import ped from '../templates/pediatrics.v1.json';

const GROUPS = [
  ['Patients', ['patient.register', 'patient.readNames']],
  ['Visits', ['triage.write', 'note.write', 'note.sign', 'note.readAll']],
  ['Clinic flow', ['queue.checkIn', 'queue.callNext', 'queue.manage', 'appointment.book', 'slots.manage']],
  ['Templates', ['template.propose', 'template.publish']],
  ['Dashboards', ['dashboard.operations', 'dashboard.clinical', 'dashboard.aggregates']],
  ['Admin', ['users.manageRoles', 'share.create', 'audit.readPatient']],
];

export default function Settings() {
  const { t } = useTranslation();
  const { state, dispatch, staff } = useStore();
  const errors = validateTemplate(ped);
  const who = Object.fromEntries(staff.map((s) => [s.uid, s.name]));
  return (
    <div className="pb-24">
      <PageHead title={t('settings')}><button className="btn-line" onClick={() => dispatch({ type: 'reset' })}>{t('resetDemo')}</button></PageHead>
      <div className="px-5 md:px-8 grid gap-6 xl:grid-cols-2">
        <section className="bg-paper-sheet border border-rule overflow-x-auto xl:col-span-2">
          <h2 className="font-medium px-5 pt-5">What each role can do</h2>
          <p className="text-sm text-ink-soft px-5">The same table is enforced by the database rules, not only by this screen.</p>
          <table className="text-sm mt-3 min-w-[760px] w-full">
            <thead><tr className="border-b border-rule"><th className="text-start font-normal px-5 py-2 text-ink-soft">Permission</th>{ROLES.map((r) => <th key={r} className="font-normal px-2 py-2 text-ink-soft capitalize">{r.replace('_', ' ')}</th>)}</tr></thead>
            <tbody>
              {GROUPS.map(([g, acts]) => (
                <React.Fragment key={g}>
                  <tr><td colSpan={ROLES.length + 1} className="px-5 pt-4 pb-1 font-medium">{g}</td></tr>
                  {acts.map((a) => (
                    <tr key={a} className="border-t border-rule">
                      <td className="px-5 py-2 text-ink-soft">{a.split('.')[1].replace(/([A-Z])/g, ' $1').toLowerCase()}</td>
                      {ROLES.map((r) => <td key={r} className="text-center">{ROLE_ACTIONS[r][a] ? <span className="text-pen" aria-label="allowed">●</span> : <span className="text-rule" aria-label="not allowed">·</span>}</td>)}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </section>
        <section className="bg-paper-sheet border border-rule p-5">
          <h2 className="font-medium">Specialty templates</h2>
          <table className="w-full text-sm mt-3">
            <tbody>
              <tr className="border-t border-rule"><td className="py-2.5">{label(ped.title, 'en')}</td><td className="num text-ink-soft">v{ped.version}</td><td className="text-ink-soft">{ped.sections.length} sections, {allFields(ped).length} fields, {ped.flags.length} alerts, {allFields(ped).filter((f) => f.code).length + allFields(ped).flatMap((f) => f.options || []).filter((o) => o.code).length} coded (ICD-10, LOINC)</td><td className={errors.length ? 'text-triage-emergency' : 'text-triage-routine'}>{errors.length ? `${errors.length} problems` : 'Published'}</td></tr>
              <tr className="border-t border-rule text-ink-faint"><td className="py-2.5">Internal medicine</td><td /><td colSpan="2">Planned for phase 5</td></tr>
            </tbody>
          </table>
        </section>
        <section className="bg-paper-sheet border border-rule p-5">
          <h2 className="font-medium">Audit trail, this browser</h2>
          <p className="text-sm text-ink-soft">Every view, triage, signature and booking is logged. In production a server function writes this and nobody can edit it.</p>
          <ol className="mt-3 text-sm ruled max-h-72 overflow-y-auto">
            {state.audit.slice(0, 40).map((a, i) => <li key={i} className="py-2 flex gap-3"><span className="num text-ink-faint w-14">{new Date(a.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span><span>{who[a.who]}</span><span className="text-ink-soft">{a.what}</span></li>)}
            {!state.audit.length && <li className="py-2 text-ink-faint">Nothing yet. Open a patient to see the first entry.</li>}
          </ol>
        </section>
      </div>
    </div>
  );
}
