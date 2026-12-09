import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { drugById, stockStatus } from '../lib/orders.js';
import { PageHead, NoAccess, Drawer, Tabs, Empty, Field, Stat, fmtDateTime } from '../components/ui.jsx';

// Stock: on hand by batch, reorder levels and expiry, the core of OpenMRS's
// stock management module. Dispensing draws it down.
export default function Stock() {
  const { t } = useTranslation();
  const { state, dispatch, user } = useStore();
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [receiving, setReceiving] = useState(null);
  if (!can(user, 'stock.manage')) return <NoAccess />;
  const rows = state.stock.map((s) => ({ s, d: drugById(s.id), st: stockStatus(s) }));
  const filt = rows.filter(({ d, st }) => (tab === 'low' ? st.low : tab === 'expiry' ? st.expiringSoon : true) && (!q || `${d?.name} ${d?.form}`.toLowerCase().includes(q.toLowerCase())));
  const moves = state.dispenses.slice(0, 8);
  return (
    <div className="pb-24">
      <PageHead eyebrow="Pharmacy" title={t('stock')} sub="First to expire, first out." />
      <div className="px-5 md:px-8 grid gap-4 grid-cols-2 lg:grid-cols-4 mb-6">
        <Stat icon="box" label="Items tracked" value={rows.length} />
        <Stat icon="alert" label="At or under reorder level" value={rows.filter((r) => r.st.low).length} tone={rows.some((r) => r.st.low) ? 'amber' : ''} />
        <Stat icon="alert" label="Out of stock" value={rows.filter((r) => r.st.out).length} tone={rows.some((r) => r.st.out) ? 'red' : ''} />
        <Stat icon="calendar" label="Expiring within 90 days" value={rows.filter((r) => r.st.expiringSoon).length} />
      </div>
      <div className="px-5 md:px-8 grid gap-6 xl:grid-cols-[1fr_320px]">
        <div>
          <div className="flex flex-wrap items-end gap-3 justify-between">
            <Tabs value={tab} onChange={setTab} tabs={[['all', 'All items', rows.length], ['low', 'Reorder', rows.filter((r) => r.st.low).length], ['expiry', 'Expiring', rows.filter((r) => r.st.expiringSoon).length]]} />
            <input className="field h-9 max-w-xs" placeholder="Filter items" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="card mt-4 overflow-x-auto">
            {!filt.length ? <Empty icon="box" title="No items" /> : (
              <table className="tbl">
                <thead><tr><th>Item</th><th className="text-end">On hand</th><th className="text-end hidden sm:table-cell">Reorder at</th><th className="hidden md:table-cell">Batches</th><th /></tr></thead>
                <tbody>
                  {filt.map(({ s, d, st }) => (
                    <tr key={s.id}>
                      <td><span className="font-medium">{d?.name}</span><span className="block text-xs text-ink-faint">{d?.form}</span></td>
                      <td className="text-end num"><span className={st.out ? 'text-triage-emergency font-medium' : st.low ? 'text-triage-priority font-medium' : ''}>{st.onHand}</span><span className="block text-xs text-ink-faint">{d?.dispense}</span></td>
                      <td className="text-end num text-ink-soft hidden sm:table-cell">{s.reorder}</td>
                      <td className="hidden md:table-cell">{s.batches.filter((b) => b.qty > 0).map((b) => <div key={b.lot} className="text-xs num text-ink-soft">{b.lot}: {b.qty} · exp {b.expiry}{new Date(b.expiry) - Date.now() < 90 * 864e5 && <span className="badge-amber ms-1.5">Soon</span>}</div>)}{!s.batches.some((b) => b.qty > 0) && <span className="badge-red">None</span>}</td>
                      <td className="text-end"><button className="btn-line btn-sm" onClick={() => setReceiving(s)}>Receive</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <section className="card self-start">
          <div className="card-head"><h2 className="card-title">Recent dispensing</h2></div>
          {!moves.length ? <p className="px-5 py-4 text-sm text-ink-faint">Nothing dispensed yet.</p> : <ul className="divide-y divide-rule">{moves.map((m) => <li key={m.id} className="px-5 py-2.5 text-sm"><span className="font-medium">−{m.quantity}</span> {drugById(m.drugId)?.name}<span className="block text-xs text-ink-faint">{fmtDateTime(m.at)} · {m.by}</span></li>)}</ul>}
        </section>
      </div>
      {receiving && <Receive item={receiving} onClose={() => setReceiving(null)} onSave={(x) => { dispatch({ type: 'receiveStock', id: receiving.id, ...x }); setReceiving(null); }} onReorder={(reorder) => dispatch({ type: 'adjustStock', id: receiving.id, reorder })} />}
    </div>
  );
}

function Receive({ item, onClose, onSave, onReorder }) {
  const d = drugById(item.id);
  const [f, setF] = useState({ lot: '', qty: '', expiry: '' });
  const [reorder, setReorder] = useState(item.reorder);
  return (
    <Drawer title={`Receive ${d?.name}`} sub={d?.form} onClose={onClose} footer={<><button className="btn-pen" disabled={!f.lot || !(Number(f.qty) > 0) || !f.expiry} onClick={() => onSave(f)}>Add to stock</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Batch / lot"><input className="field" value={f.lot} onChange={(e) => setF({ ...f, lot: e.target.value })} /></Field>
        <Field label={`Quantity (${d?.dispense})`}><input type="number" className="field num" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
        <Field label="Expiry date"><input type="date" className="field" value={f.expiry} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setF({ ...f, expiry: e.target.value })} /></Field>
      </div>
      <div className="mt-6 pt-5 border-t border-rule flex items-end gap-2">
        <Field label="Reorder level" className="flex-1"><input type="number" className="field num" value={reorder} onChange={(e) => setReorder(e.target.value)} /></Field>
        <button className="btn-line" onClick={() => onReorder(reorder)}>Save level</button>
      </div>
    </Drawer>
  );
}
