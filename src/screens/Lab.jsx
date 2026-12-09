import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { ageLabel } from '../lib/growth.js';
import { testById, resultFlag, resultFlags } from '../lib/orders.js';
import { PageHead, NoAccess, Drawer, Tabs, Empty, Avatar, since, fmtDateTime } from '../components/ui.jsx';
import { flagBadge } from './chart/common.jsx';

// The lab worklist: ordered, in progress, completed, the three tabs of
// OpenMRS 3's laboratory app. Results go straight back to the chart.
export default function Lab() {
  const { t } = useTranslation();
  const { state, dispatch, user } = useStore();
  const [tab, setTab] = useState('new');
  const [entering, setEntering] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  if (!can(user, 'lab.work') && !can(user, 'lab.read')) return <NoAccess />;
  const work = can(user, 'lab.work');
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const labs = state.orders.filter((o) => o.kind === 'lab' && byId[o.patientId]);
  const list = labs.filter((o) => (tab === 'completed' ? ['completed', 'rejected'].includes(o.fulfillment) : o.fulfillment === tab))
    .sort((a, b) => (tab === 'completed' ? b.at - a.at : (a.urgency === 'stat' ? -1 : 0) - (b.urgency === 'stat' ? -1 : 0) || a.at - b.at));
  const result = (o) => state.results.find((r) => r.orderId === o.id);
  const n = (f) => labs.filter((o) => (f === 'completed' ? ['completed', 'rejected'].includes(o.fulfillment) : o.fulfillment === f)).length;

  return (
    <div className="pb-24">
      <PageHead eyebrow="Laboratory" title={t('labWorklist')} sub={`${n('new')} waiting for a sample · ${n('in_progress')} in progress`} />
      <div className="px-5 md:px-8">
        <Tabs value={tab} onChange={setTab} tabs={[['new', 'Tests ordered', n('new')], ['in_progress', 'In progress', n('in_progress')], ['completed', 'Completed', n('completed')]]} />
        <div className="card mt-4 overflow-x-auto">
          {!list.length ? <Empty icon="flask" title="Nothing in this list" /> : (
            <table className="tbl">
              <thead><tr><th>Patient</th><th>Test</th><th className="hidden md:table-cell">Ordered</th><th>Urgency</th><th className="text-end">{tab === 'completed' ? 'Result' : 'Action'}</th></tr></thead>
              <tbody>
                {list.map((o) => {
                  const p = byId[o.patientId], t = testById(o.testId), r = result(o);
                  const flags = r ? resultFlags(t, r.values) : [];
                  return (
                    <tr key={o.id}>
                      <td><Link to={`/patients/${p.id}/results`} className="flex items-center gap-2.5"><Avatar name={p.name} size={30} /><span><span className="block font-medium hover:text-pen">{p.name}</span><span className="block text-xs text-ink-faint num">{p.mrn} · {ageLabel(p.dob)}</span></span></Link></td>
                      <td><span className="font-medium">{t?.name}</span><span className="block text-xs text-ink-faint">{t?.specimen}</span></td>
                      <td className="hidden md:table-cell text-ink-soft num whitespace-nowrap">{since(o.at)} ago<span className="block text-xs text-ink-faint">{o.by}</span></td>
                      <td>{o.urgency === 'stat' ? <span className="badge-amber">Urgent</span> : <span className="badge-gray">Routine</span>}</td>
                      <td className="text-end whitespace-nowrap">
                        {tab === 'new' && work && <><button className="btn-pen btn-sm" onClick={() => dispatch({ type: 'labPickUp', id: o.id })}>Take sample</button><button className="btn-ghost btn-sm ms-1" onClick={() => { setRejecting(o); setReason(''); }}>Reject</button></>}
                        {tab === 'in_progress' && work && <button className="btn-pen btn-sm" onClick={() => setEntering(o)}>Enter result</button>}
                        {tab === 'completed' && (o.fulfillment === 'rejected' ? <span className="badge-red">Rejected</span> : flags.length ? flagBadge(flags.find((f) => f.flag === 'critical')?.flag || flags[0].flag) : <span className="badge-green">Normal</span>)}
                        {!work && tab !== 'completed' && <span className="text-xs text-ink-faint">Lab staff only</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {entering && <ResultForm o={entering} p={byId[entering.patientId]} onClose={() => setEntering(null)} onSave={(values) => { dispatch({ type: 'labResult', id: entering.id, values }); setEntering(null); }} />}
      {rejecting && (
        <Drawer title="Reject this order" sub={`${testById(rejecting.testId)?.name} · ${byId[rejecting.patientId].name}`} onClose={() => setRejecting(null)} footer={<><button className="btn btn-sm h-10 bg-triage-emergency text-white" disabled={!reason} onClick={() => { dispatch({ type: 'labReject', id: rejecting.id, reason }); setRejecting(null); }}>Reject</button><button className="btn-line" onClick={() => setRejecting(null)}>Cancel</button></>}>
          <div className="space-y-2">{['Sample haemolysed', 'Sample clotted', 'Not enough sample', 'Reagent out of stock', 'Duplicate order'].map((x) => <label key={x} className="flex items-center gap-2 text-sm"><input type="radio" checked={reason === x} onChange={() => setReason(x)} />{x}</label>)}</div>
        </Drawer>
      )}
    </div>
  );
}

function ResultForm({ o, p, onClose, onSave }) {
  const t = testById(o.testId);
  const [v, setV] = useState({});
  const done = t.analytes.every((a) => v[a.id] !== undefined && v[a.id] !== '');
  return (
    <Drawer title={`Result: ${t.name}`} sub={`${p.name} · ordered ${fmtDateTime(o.at)}`} onClose={onClose} footer={<><button className="btn-pen" disabled={!done} onClick={() => onSave(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, t.analytes.find((a) => a.id === k).answers ? x : Number(x)])))}>Save and send to chart</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <div className="space-y-5">
        {t.analytes.map((a) => {
          const f = resultFlag(a, v[a.id]);
          return (
            <div key={a.id}>
              <div className="flex justify-between text-sm"><span className="text-ink-soft">{a.name}</span>{a.range && <span className="text-xs text-ink-faint num">Reference {a.range[0]}–{a.range[1]} {a.unit}</span>}</div>
              {a.answers ? (
                <div className="mt-1.5 flex flex-wrap gap-2">{a.answers.map((x) => <button key={x} type="button" aria-pressed={v[a.id] === x} onClick={() => setV({ ...v, [a.id]: x })} className={`btn btn-sm ${v[a.id] === x ? (a.abnormal?.includes(x) ? 'bg-triage-emergency text-white' : 'bg-pen text-white') : 'btn-line'}`}>{x}</button>)}</div>
              ) : (
                <div className="relative mt-1"><input type="number" step="any" inputMode="decimal" className={`field num text-lg pe-20 ${f ? 'border-triage-priority' : ''}`} value={v[a.id] ?? ''} onChange={(e) => setV({ ...v, [a.id]: e.target.value })} /><span className="absolute end-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">{a.unit}</span></div>
              )}
              {f && <div className="mt-1">{flagBadge(f)}{f === 'critical' && <span className="text-xs text-triage-emergency ms-2">Saving raises an alert for the clinician.</span>}</div>}
            </div>
          );
        })}
      </div>
    </Drawer>
  );
}
