import React, { useMemo, useState } from 'react';
import { can } from '../../lib/access.js';
import { DRUGS, FREQUENCIES, ROUTES, LAB_TESTS } from '../../demo/catalog.js';
import { suggestDose, dosesInCourse, orderLine, isActive, validateDrugOrder, drugById, testById, resultFlag, resultFlags } from '../../lib/orders.js';
import { drugAllergyConflict, duplicateOrder } from '../../lib/cds.js';
import { Card, Drawer, Empty, Icon, Field, Tabs, fmtDate, fmtDateTime } from '../../components/ui.jsx';
import { SectionHead, flagBadge } from './common.jsx';
import PrintSheet, { printSheet } from '../../components/PrintSheet.jsx';

const lastWeight = (p) => p.growth?.at(-1)?.weight;

function DrugForm({ p, onAdd, onCancel }) {
  const [q, setQ] = useState('');
  const [drug, setDrug] = useState(null);
  const [o, setO] = useState({});
  const w = lastWeight(p);
  const pickDrug = (d) => { setDrug(d); setO({ kind: 'drug', drugId: d.id, dose: suggestDose(d, w) ?? '', unit: d.unit, route: d.route, frequency: 'bd', durationDays: 5, instructions: '' }); };
  const hits = DRUGS.filter((d) => !q || `${d.name} ${d.form}`.toLowerCase().includes(q.toLowerCase()));
  if (!drug) {
    return (
      <div>
        <input autoFocus className="field" placeholder="Search the formulary" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="mt-2 card divide-y divide-rule max-h-80 overflow-y-auto">
          {hits.map((d) => {
            const clash = drugAllergyConflict(p, d.name);
            return <li key={d.id}><button onClick={() => pickDrug(d)} className="w-full text-start px-4 py-2.5 hover:bg-paper-raised"><span className="font-medium text-sm">{d.name}</span> <span className="text-sm text-ink-soft">{d.form}</span>{clash && <span className="ms-2 badge-red">Allergy: {clash}</span>}</button></li>;
          })}
        </ul>
        <button className="btn-ghost btn-sm mt-3" onClick={onCancel}>Back to basket</button>
      </div>
    );
  }
  const problems = validateDrugOrder(o, w);
  const doseProblems = problems.filter((x) => x.includes('above the'));
  const qty = dosesInCourse(o.frequency, o.durationDays);
  const clash = drugAllergyConflict(p, drug.name);
  const set = (k) => (e) => setO({ ...o, [k]: e.target.value });
  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-paper-raised border border-rule px-4 py-3"><div className="font-medium">{drug.name}</div><div className="text-sm text-ink-soft">{drug.form} · ATC {drug.atc || '—'}</div></div>
      {clash && <p role="alert" className="rounded-lg bg-tint-emergency text-triage-emergency text-sm px-4 py-3">This child is allergic to {clash}. {drug.name} belongs to that class. Pick another drug unless you are sure it is safe.</p>}
      {doseProblems.length > 0 && <div role="alert" className="rounded-lg bg-tint-emergency text-triage-emergency text-sm px-4 py-3">{doseProblems.map((x) => <p key={x}>{x} Change the dose to add this order.</p>)}</div>}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Dose" hint={drug.mgPerKg && w ? `${drug.mgPerKg} ${drug.unit}/kg at ${w} kg = ${suggestDose(drug, w)} ${drug.unit}` : undefined}><input type="number" className="field num" value={o.dose} onChange={set('dose')} /></Field>
        <Field label="Unit"><input className="field" value={o.unit} onChange={set('unit')} /></Field>
        <Field label="Route"><select className="field" value={o.route} onChange={set('route')}>{ROUTES.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="How often"><select className="field" value={o.frequency} onChange={set('frequency')}>{FREQUENCIES.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>
        <Field label="Days"><input type="number" className="field num" value={o.durationDays} onChange={set('durationDays')} disabled={o.frequency === 'stat'} /></Field>
        <Field label={`Quantity to dispense (${drug.dispense})`} hint={qty ? `${qty} doses in the course` : undefined}><input type="number" className="field num" value={o.quantity ?? ''} placeholder="1" onChange={set('quantity')} /></Field>
      </div>
      <Field label="Instructions for the guardian"><textarea rows="2" className="field h-auto py-2" value={o.instructions} onChange={set('instructions')} placeholder="e.g. after food, finish the course" /></Field>
      <div className="flex gap-2">
        <button className="btn-pen" disabled={problems.length > 0} onClick={() => onAdd({ ...o, dose: Number(o.dose), durationDays: Number(o.durationDays) || 0, quantity: Number(o.quantity) || 1, allergyOverride: clash || undefined })}>Add to basket</button>
        <button className="btn-line" onClick={() => setDrug(null)}>Change drug</button>
        {problems.length > 0 && <span className="text-sm text-ink-faint self-center">{problems[0]}</span>}
      </div>
    </div>
  );
}

function LabForm({ onAdd, onCancel }) {
  const [sel, setSel] = useState({});
  const [urgency, setUrgency] = useState('routine');
  const ids = Object.keys(sel).filter((k) => sel[k]);
  return (
    <div>
      <ul className="card divide-y divide-rule">
        {LAB_TESTS.map((t) => (
          <li key={t.id}><label className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-paper-raised">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--pen))]" checked={Boolean(sel[t.id])} onChange={(e) => setSel({ ...sel, [t.id]: e.target.checked })} />
            <span className="flex-1 text-sm"><span className="font-medium">{t.name}</span><span className="block text-xs text-ink-faint">{t.specimen} · LOINC {t.loinc}</span></span>
          </label></li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-3 text-sm"><span className="text-ink-soft">Urgency</span>{['routine', 'stat'].map((u) => <label key={u} className="flex items-center gap-1.5"><input type="radio" checked={urgency === u} onChange={() => setUrgency(u)} />{u === 'stat' ? 'Urgent' : 'Routine'}</label>)}</div>
      <div className="mt-4 flex gap-2"><button className="btn-pen" disabled={!ids.length} onClick={() => onAdd(ids.map((testId) => ({ kind: 'lab', testId, urgency })))}>Add {ids.length || ''} test{ids.length === 1 ? '' : 's'}</button><button className="btn-line" onClick={onCancel}>Back to basket</button></div>
    </div>
  );
}

/** The order basket: drugs and tests collected, then signed as one act. */
export function OrderBasket({ p, state, basket, setBasket, onClose, onSign, start = 'basket' }) {
  const [mode, setMode] = useState(start);
  const dupes = basket.filter((o) => o.kind === 'drug' && duplicateOrder(state.orders, p.id, o.drugId));
  return (
    <Drawer title="Order basket" sub={`${p.name} · ${lastWeight(p) ? `${lastWeight(p)} kg` : 'no weight recorded'}`} onClose={onClose} width="max-w-xl"
      footer={mode === 'basket' && <><button className="btn-pen" disabled={!basket.length} onClick={onSign}>Sign and close ({basket.length})</button><button className="btn-line" onClick={onClose}>Keep for later</button>{basket.length > 0 && <button className="btn-ghost ms-auto" onClick={() => setBasket([])}>Clear</button>}</>}>
      {mode === 'drug' && <DrugForm p={p} onCancel={() => setMode('basket')} onAdd={(o) => { setBasket([...basket, o]); setMode('basket'); }} />}
      {mode === 'lab' && <LabForm onCancel={() => setMode('basket')} onAdd={(os) => { setBasket([...basket, ...os]); setMode('basket'); }} />}
      {mode === 'basket' && (
        <div className="space-y-5">
          {[['drug', 'Drug orders', 'pill'], ['lab', 'Lab tests', 'flask']].map(([k, title, icon]) => {
            const items = basket.map((o, i) => [o, i]).filter(([o]) => o.kind === k);
            return (
              <section key={k} className="card">
                <div className="card-head"><h3 className="card-title flex items-center gap-2"><Icon name={icon} className="h-4 w-4 text-ink-faint" />{title}<span className="num text-ink-faint text-sm">{items.length}</span></h3><button className="btn-line btn-sm" onClick={() => setMode(k)}><Icon name="plus" className="h-4 w-4" />Add</button></div>
                {!items.length ? <p className="px-5 py-4 text-sm text-ink-faint">Nothing added.</p> : (
                  <ul className="divide-y divide-rule">
                    {items.map(([o, i]) => (
                      <li key={i} className="px-5 py-3 flex gap-3 text-sm">
                        <span className="flex-1">{orderLine(o)}{o.kind === 'drug' && <span className="block text-xs text-ink-faint">Dispense {o.quantity} {drugById(o.drugId)?.dispense}{o.instructions ? ` · ${o.instructions}` : ''}</span>}{o.allergyOverride && <span className="block text-xs text-triage-emergency">Ordered despite {o.allergyOverride} allergy</span>}</span>
                        <button className="text-ink-faint hover:text-triage-emergency" onClick={() => setBasket(basket.filter((_, n) => n !== i))} aria-label="Remove"><Icon name="close" className="h-4 w-4" /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
          {dupes.length > 0 && <p className="rounded-lg bg-tint-priority text-triage-priority text-sm px-4 py-3">Already active: {dupes.map((o) => drugById(o.drugId)?.name).join(', ')}. Signing adds a second order.</p>}
          <p className="text-xs text-ink-faint">Signed drug orders go to Dispensing. Signed tests go to the lab worklist.</p>
        </div>
      )}
    </Drawer>
  );
}

const FUL = { new: ['badge-amber', 'Waiting'], in_progress: ['badge-pen', 'In progress'], completed: ['badge-green', 'Done'], dispensed: ['badge-green', 'Dispensed'], rejected: ['badge-red', 'Rejected'], paused: ['badge-gray', 'On hold'], closed: ['badge-gray', 'Closed'] };

export function MedicationsTab({ p, state, user, dispatch, openBasket }) {
  const [tab, setTab] = useState('active');
  const [rxSheet, setRxSheet] = useState(null);
  const [stopping, setStopping] = useState(null);
  const [reason, setReason] = useState('');
  const all = state.orders.filter((o) => o.patientId === p.id && o.kind === 'drug').sort((a, b) => b.at - a.at);
  const act = all.filter((o) => isActive(o));
  const list = tab === 'active' ? act : all.filter((o) => !isActive(o));
  const write = can(user, 'order.write');
  return (
    <div>
      <SectionHead title="Medications" sub="Drug orders. Weight-based doses use the last weight recorded.">
        {act.length > 0 && <button className="btn-line" onClick={() => { setRxSheet([...act]); printSheet(); }}>Print prescription</button>}
        {write && <button className="btn-pen" onClick={() => openBasket('drug')}><Icon name="plus" className="h-4 w-4" />Add drug order</button>}
      </SectionHead>
      {rxSheet && (
        <PrintSheet title="Prescription" patient={p} sub={lastWeight(p) ? `Weight ${lastWeight(p)} kg` : ''}>
          <table><tbody>
            {rxSheet.map((o) => (
              <tr key={o.id}><td><b>{orderLine(o)}</b>{o.instructions ? <div>{o.instructions}</div> : null}<div style={{ fontSize: '11px' }}>{drugById(o.drugId)?.form} · {o.by}</div></td></tr>
            ))}
          </tbody></table>
          {p.allergies?.length > 0 && <p style={{ marginTop: '8pt' }}><b>Allergies:</b> {p.allergies.join(', ')}</p>}
        </PrintSheet>
      )}
      <Card pad={false}>
        <Tabs className="px-3" value={tab} onChange={setTab} tabs={[['active', 'Active', act.length], ['past', 'Past', all.length - act.length]]} />
        {!list.length ? <Empty icon="pill" title={tab === 'active' ? 'No active medications' : 'No past medications'} /> : (
          <ul className="divide-y divide-rule">
            {list.map((o) => (
              <li key={o.id} className="px-5 py-3.5 flex flex-wrap gap-x-4 gap-y-1 items-start">
                <div className="flex-1 min-w-[220px]">
                  <div className="font-medium text-[14.5px]">{orderLine(o)}</div>
                  <div className="text-xs text-ink-faint mt-0.5">{drugById(o.drugId)?.form} · ordered {fmtDate(o.at)} by {o.by}{o.instructions ? ` · ${o.instructions}` : ''}</div>
                  {o.status === 'discontinued' && <div className="text-xs text-ink-soft mt-0.5">Stopped {fmtDate(o.stoppedAt)} by {o.stoppedBy}{o.stopReason ? `: ${o.stopReason}` : ''}</div>}
                </div>
                <span className={FUL[o.fulfillment]?.[0] || 'badge-gray'}>{FUL[o.fulfillment]?.[1] || o.fulfillment}</span>
                {tab === 'active' && write && stopping !== o.id && <button className="text-sm text-ink-soft hover:text-triage-emergency" onClick={() => { setStopping(o.id); setReason(''); }}>Discontinue</button>}
                {stopping === o.id && <div className="w-full flex flex-wrap gap-2 mt-2"><input autoFocus className="field h-9 flex-1 min-w-[180px]" placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} /><button className="btn btn-sm bg-triage-emergency text-white" onClick={() => { dispatch({ type: 'stopOrder', id: o.id, reason }); setStopping(null); }}>Stop this drug</button><button className="btn-line btn-sm" onClick={() => setStopping(null)}>Keep</button></div>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function ResultsTab({ p, state, user, openBasket }) {
  const [tab, setTab] = useState('results');
  const [resSheet, setResSheet] = useState(null);
  const results = state.results.filter((r) => r.patientId === p.id).sort((a, b) => b.at - a.at);
  const orders = state.orders.filter((o) => o.patientId === p.id && o.kind === 'lab').sort((a, b) => b.at - a.at);
  const open = orders.filter((o) => ['new', 'in_progress'].includes(o.fulfillment));
  // Trend view: each analyte over time.
  const trend = useMemo(() => {
    const m = {};
    for (const r of [...results].reverse()) for (const a of testById(r.testId)?.analytes || []) if (r.values[a.id] != null && !a.answers) (m[a.id] ||= { a, pts: [] }).pts.push({ at: r.at, v: Number(r.values[a.id]) });
    return Object.values(m);
  }, [results]);
  return (
    <div>
      <SectionHead title="Lab orders and results" sub="Results are flagged against each test's reference range.">
        {results.length > 0 && <button className="btn-line" onClick={() => { setResSheet([...results]); printSheet(); }}>Print results</button>}
        {can(user, 'order.write') && <button className="btn-pen" onClick={() => openBasket('lab')}><Icon name="plus" className="h-4 w-4" />Order tests</button>}
      </SectionHead>
      {resSheet && (
        <PrintSheet title="Laboratory results" patient={p}>
          {resSheet.map((r) => {
            const t = testById(r.testId);
            return (
              <div key={r.id} style={{ marginBottom: '10pt' }}>
                <div><b>{t?.name}</b> · {fmtDateTime(r.at)} · {r.by}</div>
                <table><tbody>
                  {(t?.analytes || []).map((a) => { const f = resultFlag(a, r.values[a.id]); return (
                    <tr key={a.id}><td>{a.name}</td><td>{r.values[a.id] ?? '—'} {a.unit}</td><td>{a.range ? `${a.range[0]}–${a.range[1]}` : ''}</td><td>{f ? f.toUpperCase() : ''}</td></tr>
                  ); })}
                </tbody></table>
              </div>
            );
          })}
        </PrintSheet>
      )}
      <Card pad={false}>
        <Tabs className="px-3" value={tab} onChange={setTab} tabs={[['results', 'Results', results.length], ['trends', 'Trends', trend.length], ['orders', 'Open orders', open.length]]} />
        {tab === 'results' && (!results.length ? <Empty icon="flask" title="No results yet" /> : (
          <div className="divide-y divide-rule">
            {results.map((r) => {
              const t = testById(r.testId);
              const flags = resultFlags(t, r.values);
              return (
                <div key={r.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-baseline gap-x-3"><span className="font-medium">{t?.name}</span><span className="text-xs text-ink-faint num">{fmtDateTime(r.at)} · {r.by}</span>{flags.length > 0 && <span className="badge-amber ms-auto">{flags.length} out of range</span>}</div>
                  <table className="w-full text-sm mt-2">
                    <tbody>
                      {t?.analytes.map((a) => { const f = resultFlag(a, r.values[a.id]); return (
                        <tr key={a.id} className="border-t border-rule first:border-0">
                          <td className="py-1.5 text-ink-soft w-1/2">{a.name}</td>
                          <td className={`py-1.5 num ${f ? 'font-medium text-triage-priority' : ''} ${f === 'critical' || f === 'abnormal' ? '!text-triage-emergency' : ''}`}>{r.values[a.id] ?? '—'} <span className="text-ink-faint text-xs font-normal">{a.unit}</span></td>
                          <td className="py-1.5 text-xs text-ink-faint num hidden sm:table-cell">{a.range ? `${a.range[0]}–${a.range[1]}` : a.answers ? 'Coded' : ''}</td>
                          <td className="py-1.5 text-end">{flagBadge(f)}</td>
                        </tr>
                      ); })}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        ))}
        {tab === 'trends' && (!trend.length ? <Empty icon="activity" title="No numeric results yet" /> : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {trend.map(({ a, pts }) => <Trend key={a.id} a={a} pts={pts} />)}
          </div>
        ))}
        {tab === 'orders' && (!open.length ? <Empty icon="flask" title="No open lab orders" /> : (
          <table className="tbl"><thead><tr><th>Test</th><th>Ordered</th><th>Status</th></tr></thead>
            <tbody>{open.map((o) => <tr key={o.id}><td className="font-medium">{orderLine(o)}</td><td className="text-ink-soft num">{fmtDateTime(o.at)}<span className="block text-xs">{o.by}</span></td><td><span className={FUL[o.fulfillment][0]}>{o.fulfillment === 'new' ? 'Waiting for sample' : 'In the lab'}</span></td></tr>)}</tbody>
          </table>
        ))}
      </Card>
    </div>
  );
}

function Trend({ a, pts }) {
  const W = 260, H = 90;
  const vals = pts.map((p) => p.v);
  const lo = Math.min(...vals, a.range?.[0] ?? Infinity), hi = Math.max(...vals, a.range?.[1] ?? -Infinity);
  const pad = (hi - lo) * 0.15 || 1;
  const y = (v) => H - 8 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - 16);
  const x = (i) => (pts.length === 1 ? W / 2 : 10 + (i / (pts.length - 1)) * (W - 20));
  const last = pts.at(-1), f = resultFlag(a, last.v);
  return (
    <div className="rounded-lg border border-rule p-3">
      <div className="flex items-baseline justify-between"><span className="text-sm text-ink-soft">{a.name}</span><span className={`num font-medium ${f ? 'text-triage-priority' : ''}`}>{last.v} <span className="text-xs text-ink-faint font-normal">{a.unit}</span></span></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full mt-2" role="img" aria-label={`${a.name} trend`}>
        {a.range && <rect x="0" width={W} y={y(a.range[1])} height={Math.max(1, y(a.range[0]) - y(a.range[1]))} style={{ fill: 'rgb(var(--routine-tint))' }} />}
        <polyline points={pts.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')} fill="none" style={{ stroke: 'rgb(var(--pen))' }} strokeWidth="2" />
        {pts.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.v)} r="3.5" style={{ fill: resultFlag(a, p.v) ? 'rgb(var(--priority))' : 'rgb(var(--pen))' }}><title>{`${fmtDate(p.at)}: ${p.v}`}</title></circle>)}
      </svg>
      <div className="text-[11px] text-ink-faint">{pts.length} result{pts.length > 1 ? 's' : ''}{a.range ? ` · usual ${a.range[0]}–${a.range[1]}` : ''}</div>
    </div>
  );
}
