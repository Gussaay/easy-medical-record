import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { ageLabel } from '../lib/growth.js';
import { drugById, orderLine, stockStatus, dosesInCourse } from '../lib/orders.js';
import { drugAllergyConflict } from '../lib/cds.js';
import { PageHead, NoAccess, Drawer, Tabs, Empty, Avatar, Field, since, fmtDateTime } from '../components/ui.jsx';

// Dispensing: prescriptions grouped by patient, as in OpenMRS 3's
// dispensing app. Dispensing takes stock first-to-expire first-out.
export default function Pharmacy() {
  const { t } = useTranslation();
  const { state, dispatch, user } = useStore();
  const [tab, setTab] = useState('active');
  const [disp, setDisp] = useState(null);
  if (!can(user, 'pharmacy.dispense')) return <NoAccess />;
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const rx = state.orders.filter((o) => o.kind === 'drug' && byId[o.patientId]);
  const pick = { active: (o) => o.status === 'active' && o.fulfillment === 'new', paused: (o) => o.fulfillment === 'paused', done: (o) => ['dispensed', 'closed'].includes(o.fulfillment) };
  const list = rx.filter(pick[tab]).sort((a, b) => (tab === 'done' ? b.at - a.at : a.at - b.at));
  const groups = Object.values(list.reduce((m, o) => { (m[o.patientId] ||= { p: byId[o.patientId], orders: [] }).orders.push(o); return m; }, {}));
  const stockOf = (id) => state.stock.find((s) => s.id === id);
  return (
    <div className="pb-24">
      <PageHead eyebrow="Pharmacy" title={t('pharmacy')} sub={`${rx.filter(pick.active).length} prescriptions to dispense`}>
        <Link className="btn-line" to="/stock">Stock</Link>
      </PageHead>
      <div className="px-5 md:px-8">
        <Tabs value={tab} onChange={setTab} tabs={[['active', 'To dispense', rx.filter(pick.active).length], ['paused', 'On hold', rx.filter(pick.paused).length], ['done', 'Dispensed', rx.filter(pick.done).length]]} />
        {!groups.length ? <div className="card mt-4"><Empty icon="pill" title="Nothing here" /></div> : (
          <div className="mt-4 space-y-4">
            {groups.map(({ p, orders }) => (
              <section key={p.id} className="card">
                <div className="card-head">
                  <Link to={`/patients/${p.id}/medications`} className="flex items-center gap-3"><Avatar name={p.name} size={34} /><span><span className="block font-medium hover:text-pen">{p.name}</span><span className="block text-xs text-ink-faint num">{p.mrn} · {ageLabel(p.dob)} · {p.growth?.at(-1)?.weight ? `${p.growth.at(-1).weight} kg` : 'no weight'}</span></span></Link>
                  {p.allergies?.length > 0 && <span className="badge-red">Allergy: {p.allergies.join(', ')}</span>}
                </div>
                <ul className="divide-y divide-rule">
                  {orders.map((o) => {
                    const d = drugById(o.drugId), st = stockOf(o.drugId) ? stockStatus(stockOf(o.drugId)) : null;
                    const clash = drugAllergyConflict(p, d?.name);
                    const last = state.dispenses.find((x) => x.orderId === o.id);
                    return (
                      <li key={o.id} className="px-5 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <div className="flex-1 min-w-[240px]">
                          <div className="font-medium">{orderLine(o)}</div>
                          <div className="text-xs text-ink-faint mt-0.5">{d?.form} · {o.by} · {since(o.at)} ago{o.instructions ? ` · ${o.instructions}` : ''}</div>
                          {clash && <div className="text-xs text-triage-emergency mt-0.5">Allergy to {clash}: check with the prescriber before dispensing.</div>}
                          {o.pharmacyNote && <div className="text-xs text-ink-soft mt-0.5">Note: {o.pharmacyNote}</div>}
                          {last && <div className="text-xs text-triage-routine mt-0.5">Dispensed {last.quantity} {d?.dispense} · {fmtDateTime(last.at)} · {last.by}</div>}
                        </div>
                        {st && tab !== 'done' && <span className={st.out ? 'badge-red' : st.low ? 'badge-amber' : 'badge-gray'}>{st.out ? 'Out of stock' : `${st.onHand} in stock`}</span>}
                        {tab === 'active' && <div className="flex gap-1"><button className="btn-pen btn-sm" disabled={st?.out} onClick={() => setDisp(o)}>Dispense</button><button className="btn-ghost btn-sm" onClick={() => dispatch({ type: 'pauseRx', id: o.id, fulfillment: 'paused', note: st?.out ? 'Out of stock' : 'Held for prescriber review' })}>Hold</button></div>}
                        {tab === 'paused' && <div className="flex gap-1"><button className="btn-line btn-sm" onClick={() => dispatch({ type: 'pauseRx', id: o.id, fulfillment: 'new', note: '' })}>Resume</button><button className="btn-ghost btn-sm" onClick={() => dispatch({ type: 'pauseRx', id: o.id, fulfillment: 'closed', note: 'Closed by pharmacy' })}>Close</button></div>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
      {disp && <DispenseForm o={disp} p={byId[disp.patientId]} item={stockOf(disp.drugId)} onClose={() => setDisp(null)} onSave={(quantity, note) => { dispatch({ type: 'dispense', id: disp.id, quantity, note }); setDisp(null); }} />}
    </div>
  );
}

function DispenseForm({ o, p, item, onClose, onSave }) {
  const d = drugById(o.drugId);
  const [qty, setQty] = useState(o.quantity || 1);
  const [note, setNote] = useState('');
  const st = item ? stockStatus(item) : null;
  const short = st && qty > st.onHand;
  return (
    <Drawer title={`Dispense ${d?.name}`} sub={p.name} onClose={onClose} footer={<><button className="btn-pen" disabled={!(qty > 0) || short} onClick={() => onSave(Number(qty), note)}>Dispense</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <div className="rounded-lg bg-paper-raised border border-rule px-4 py-3 text-sm"><div className="font-medium">{orderLine(o)}</div><div className="text-ink-soft">{d?.form} · {dosesInCourse(o.frequency, o.durationDays) || 'as needed'} doses</div>{o.instructions && <div className="text-ink-soft mt-1">{o.instructions}</div>}</div>
      <div className="grid grid-cols-2 gap-4 mt-5">
        <Field label={`Quantity (${d?.dispense})`} hint={st ? `${st.onHand} in stock${st.soonest ? `, next expiry ${st.soonest}` : ''}` : 'Not tracked in stock'}><input type="number" min="1" className={`field num ${short ? 'border-triage-emergency' : ''}`} value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
      </div>
      {short && <p className="text-sm text-triage-emergency mt-2">Not enough stock. Dispense what is there and hold the rest.</p>}
      <div className="mt-4"><Field label="Counselling note (optional)"><textarea rows="3" className="field h-auto py-2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. showed the mother how to use the spacer" /></Field></div>
    </Drawer>
  );
}
