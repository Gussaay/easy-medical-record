import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { ageLabel } from '../lib/growth.js';
import { CRITERIA, runCohort, toCsv } from '../lib/cohort.js';
import { CONDITIONS, PROGRAMS, DRUGS, WARDS } from '../demo/catalog.js';
import { testById, resultFlags, drugById } from '../lib/orders.js';
import { occupancy } from '../lib/wards.js';
import { PageHead, NoAccess, Tabs, Empty, Avatar, Field, Icon, fmtDate } from '../components/ui.jsx';
import PrintSheet, { printSheet } from '../components/PrintSheet.jsx';

const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

// Reports: a cohort builder and the standard registers, like OpenMRS's
// cohort builder and reporting module.
export default function Reports() {
  const { t } = useTranslation();
  const { state, dispatch, user } = useStore();
  const nav = useNavigate();
  const [tab, setTab] = useState('cohort');
  const [receipt, setReceipt] = useState(null);
  const [c, setC] = useState({});
  const [ran, setRan] = useState(null);
  if (!can(user, 'reports.run')) return <NoAccess />;
  const set = (k, v) => setC((x) => { const n = { ...x }; if (v === '' || v === false) delete n[k]; else n[k] = v; return n; });
  const cols = [
    { label: 'MRN', get: (p) => p.mrn }, { label: 'Name', get: (p) => p.name }, { label: 'Sex', get: (p) => p.sex }, { label: 'Born', get: (p) => p.dob }, { label: 'Guardian', get: (p) => p.guardian }, { label: 'Phone', get: (p) => p.phone },
  ];
  const describe = Object.entries(c).map(([k, v]) => {
    const def = CRITERIA.find((x) => x.id === k);
    const val = k === 'condition' ? CONDITIONS.find((x) => x.code === v)?.name : k === 'program' ? PROGRAMS.find((x) => x.id === v)?.name : k === 'onDrug' ? drugById(v)?.name : k === 'sex' ? (v === 'male' ? 'boys' : 'girls') : v === true ? 'yes' : v;
    return `${def.label.toLowerCase()} ${val}`;
  });

  return (
    <div className="pb-24">
      <PageHead eyebrow="Insight" title={t('reports')} sub="Find groups of patients and print the clinic's registers." />
      <div className="px-5 md:px-8">
        <Tabs value={tab} onChange={setTab} tabs={[['cohort', 'Cohort builder'], ['register', 'OPD register'], ['lab', 'Lab workload'], ['pharmacy', 'Dispensing'], ['beds', 'Bed occupancy'], ['takings', 'Takings']]} />
      </div>
      {tab === 'takings' && (() => {
        const today = new Date().toISOString().slice(0, 10);
        const charges = (state.charges || []).filter((c) => new Date(c.at).toISOString().slice(0, 10) === today);
        const live = charges.filter((c) => !c.voided);
        const total = live.reduce((s, c) => s + c.amount, 0);
        const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
        return (
          <div className="px-5 md:px-8 mt-5">
            <section className="card max-w-3xl">
              <div className="card-head"><h2 className="card-title">Today’s takings</h2><span className="num font-medium">{total.toLocaleString()} · {live.length} charge{live.length === 1 ? '' : 's'}</span></div>
              {!charges.length ? <Empty icon="box" title="No charges today">Charges appear here when a visit is signed and a visit fee is set in Administration → System.</Empty> : (
                <table className="tbl"><thead><tr><th>Patient</th><th>Charge</th><th>Amount</th><th>By</th><th /></tr></thead>
                  <tbody>{charges.map((c) => (
                    <tr key={c.id} className={c.voided ? 'opacity-50' : ''}>
                      <td className="font-medium">{byId[c.patientId]?.name || '—'}</td><td>{c.label}</td><td className="num">{c.amount.toLocaleString()}</td><td className="text-ink-soft">{c.by}</td>
                      <td className="text-end whitespace-nowrap">{!c.voided && <><button className="text-pen font-medium me-3" onClick={() => { setReceipt({ c, p: byId[c.patientId] }); printSheet(); }}>Receipt</button><button className="text-ink-faint hover:text-triage-emergency" onClick={() => dispatch({ type: 'voidCharge', id: c.id })}>Void</button></>}{c.voided && <span className="text-xs">Voided</span>}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </section>
            {receipt && (
              <PrintSheet title="Receipt" patient={receipt.p} foot="Thank you. Keep this receipt with the child’s card.">
                <table><tbody>
                  <tr><td>{receipt.c.label}</td><td style={{ textAlign: 'end' }}>{receipt.c.amount.toLocaleString()}</td></tr>
                  <tr><td><b>Total paid</b></td><td style={{ textAlign: 'end' }}><b>{receipt.c.amount.toLocaleString()}</b></td></tr>
                </tbody></table>
                <p style={{ marginTop: '6pt' }}>Received by {receipt.c.by} · {fmtDate(receipt.c.at)}</p>
              </PrintSheet>
            )}
          </div>
        );
      })()}
      {tab === 'cohort' && (
        <div className="px-5 md:px-8 mt-5 grid gap-6 xl:grid-cols-[340px_1fr]">
          <form className="card p-5 space-y-4 self-start" onSubmit={(e) => { e.preventDefault(); setRan(runCohort(state, c)); }}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Age from (months)"><input type="number" min="0" className="field num" value={c.ageMin ?? ''} onChange={(e) => set('ageMin', e.target.value)} /></Field>
              <Field label="Up to (months)"><input type="number" min="0" className="field num" value={c.ageMax ?? ''} onChange={(e) => set('ageMax', e.target.value)} /></Field>
            </div>
            <Field label="Sex"><select className="field" value={c.sex || ''} onChange={(e) => set('sex', e.target.value)}><option value="">Any</option><option value="female">Girls</option><option value="male">Boys</option></select></Field>
            <Field label="Has active condition"><select className="field" value={c.condition || ''} onChange={(e) => set('condition', e.target.value)}><option value="">Any</option>{CONDITIONS.map((x) => <option key={x.code} value={x.code}>{x.name} ({x.code})</option>)}</select></Field>
            <Field label="Enrolled in programme"><select className="field" value={c.program || ''} onChange={(e) => set('program', e.target.value)}><option value="">Any</option>{PROGRAMS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
            <Field label="Has active order for"><select className="field" value={c.onDrug || ''} onChange={(e) => set('onDrug', e.target.value)}><option value="">Any</option>{DRUGS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
            <Field label="Visited on or after"><input type="date" className="field" value={c.visitFrom || ''} onChange={(e) => set('visitFrom', e.target.value)} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(c.abnormalLab)} onChange={(e) => set('abnormalLab', e.target.checked)} />Has an abnormal lab result</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(c.admitted)} onChange={(e) => set('admitted', e.target.checked)} />Admitted now</label>
            <div className="flex gap-2 pt-1"><button className="btn-pen flex-1"><Icon name="search" className="h-4 w-4" />Find patients</button><button type="button" className="btn-ghost" onClick={() => { setC({}); setRan(null); }}>Clear</button></div>
          </form>
          <section className="card">
            <div className="card-head">
              <div><h2 className="card-title">{ran ? `${ran.length} patient${ran.length === 1 ? '' : 's'}` : 'Results'}</h2>{ran && <p className="text-xs text-ink-faint mt-0.5">{describe.length ? `Where ${describe.join(', and ')}` : 'All patients'}</p>}</div>
              {ran?.length > 0 && <div className="flex gap-2"><button className="btn-line btn-sm" onClick={() => download('cohort.csv', toCsv(ran, cols))}><Icon name="download" className="h-4 w-4" />CSV</button><button className="btn-line btn-sm" onClick={() => { dispatch({ type: 'createList', list: { name: `Cohort ${new Date().toISOString().slice(0, 10)}`, description: describe.join(', '), patientIds: ran.map((p) => p.id) } }); nav('/lists'); }}>Save as list</button></div>}
            </div>
            {!ran ? <Empty icon="report" title="Pick criteria and run">Every criterion must match. Leave a field empty to ignore it.</Empty> : !ran.length ? <Empty icon="search" title="No patients match" /> : (
              <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Patient</th><th>Age</th><th className="hidden md:table-cell">Guardian</th><th className="hidden sm:table-cell">Phone</th></tr></thead>
                <tbody>{ran.map((p) => <tr key={p.id}><td><Link to={`/patients/${p.id}`} className="flex items-center gap-2.5"><Avatar name={p.name} size={28} /><span className="font-medium hover:text-pen">{p.name}</span></Link></td><td className="num">{ageLabel(p.dob)}</td><td className="hidden md:table-cell text-ink-soft">{p.guardian}</td><td className="hidden sm:table-cell num text-ink-soft">{p.phone}</td></tr>)}</tbody>
              </table></div>
            )}
          </section>
        </div>
      )}
      {tab !== 'cohort' && <Register kind={tab} state={state} />}
    </div>
  );
}

function Register({ kind, state }) {
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const [from, setFrom] = useState(new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10));
  const t0 = new Date(from).getTime();
  const data = useMemo(() => {
    if (kind === 'register') {
      const rows = state.visits.filter((v) => v.start >= t0 && byId[v.patientId]).sort((a, b) => b.start - a.start);
      return { cols: [{ label: 'Date', get: (v) => fmtDate(v.start) }, { label: 'MRN', get: (v) => byId[v.patientId].mrn }, { label: 'Patient', get: (v) => byId[v.patientId].name }, { label: 'Age', get: (v) => ageLabel(byId[v.patientId].dob, new Date(v.start)) }, { label: 'Sex', get: (v) => byId[v.patientId].sex }, { label: 'Visit', get: (v) => v.type }, { label: 'Diagnoses', get: (v) => state.encounters.filter((e) => e.patientId === v.patientId && e.date === new Date(v.start).toISOString().slice(0, 10)).flatMap((e) => e.values.classification || []).join('; ') }], rows };
    }
    if (kind === 'lab') {
      const rows = Object.values(state.orders.filter((o) => o.kind === 'lab' && o.at >= t0).reduce((m, o) => { const k = o.testId; m[k] ||= { test: testById(k)?.name, ordered: 0, done: 0, rejected: 0, abnormal: 0 }; m[k].ordered++; if (o.fulfillment === 'completed') m[k].done++; if (o.fulfillment === 'rejected') m[k].rejected++; const r = state.results.find((x) => x.orderId === o.id); if (r && resultFlags(testById(k), r.values).length) m[k].abnormal++; return m; }, {}));
      return { cols: [{ label: 'Test', get: (r) => r.test }, { label: 'Ordered', get: (r) => r.ordered }, { label: 'Completed', get: (r) => r.done }, { label: 'Rejected', get: (r) => r.rejected }, { label: 'Abnormal', get: (r) => r.abnormal }], rows };
    }
    if (kind === 'pharmacy') {
      const rows = Object.values(state.dispenses.filter((d) => d.at >= t0).reduce((m, d) => { m[d.drugId] ||= { drug: drugById(d.drugId)?.name, unit: drugById(d.drugId)?.dispense, qty: 0, times: 0 }; m[d.drugId].qty += d.quantity; m[d.drugId].times++; return m; }, {}));
      return { cols: [{ label: 'Drug', get: (r) => r.drug }, { label: 'Times dispensed', get: (r) => r.times }, { label: 'Quantity', get: (r) => `${r.qty} ${r.unit}` }], rows };
    }
    const rows = WARDS.map((w) => ({ w, ...occupancy(w, state.admissions), admitted: state.admissions.filter((a) => a.wardId === w.id && a.admittedAt >= t0).length, discharged: state.admissions.filter((a) => a.wardId === w.id && a.dischargedAt >= t0).length }));
    return { cols: [{ label: 'Ward', get: (r) => r.w.name }, { label: 'Beds', get: (r) => r.total }, { label: 'In use', get: (r) => r.used }, { label: 'Occupancy', get: (r) => `${r.pct}%` }, { label: 'Admitted', get: (r) => r.admitted }, { label: 'Discharged', get: (r) => r.discharged }], rows };
  }, [kind, state, t0]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="px-5 md:px-8 mt-5">
      <section className="card">
        <div className="card-head">
          <label className="flex items-center gap-2 text-sm text-ink-soft">From<input type="date" className="field h-9 w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <button className="btn-line btn-sm" disabled={!data.rows.length} onClick={() => download(`${kind}.csv`, toCsv(data.rows, data.cols))}><Icon name="download" className="h-4 w-4" />CSV</button>
        </div>
        {!data.rows.length ? <Empty icon="report" title="Nothing in this period" /> : (
          <div className="overflow-x-auto"><table className="tbl"><thead><tr>{data.cols.map((c) => <th key={c.label}>{c.label}</th>)}</tr></thead>
            <tbody>{data.rows.map((r, i) => <tr key={i}>{data.cols.map((c) => <td key={c.label} className="num">{c.get(r)}</td>)}</tr>)}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
