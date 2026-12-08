import React, { useState } from 'react';
import { can } from '../../lib/access.js';
import { CONDITIONS, ALLERGENS, REACTIONS } from '../../demo/catalog.js';
import { Card, Drawer, Empty, Icon, Field, Tabs } from '../../components/ui.jsx';
import { SectionHead } from './common.jsx';

function AddCondition({ onClose, onSave }) {
  const [q, setQ] = useState('');
  const [pick, setPick] = useState(null);
  const [onset, setOnset] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState('active');
  const hits = CONDITIONS.filter((c) => !q || `${c.name} ${c.code}`.toLowerCase().includes(q.toLowerCase()));
  const free = q && !hits.length;
  return (
    <Drawer title="Record a condition" onClose={onClose}
      footer={<><button className="btn-pen" disabled={!pick && !free} onClick={() => onSave({ ...(pick || { code: '', name: q }), onset, status })}>Save</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <Field label="Search conditions (ICD-10)"><input autoFocus className="field" value={q} onChange={(e) => { setQ(e.target.value); setPick(null); }} placeholder="e.g. asthma or J45" /></Field>
      <ul className="mt-3 card divide-y divide-rule max-h-72 overflow-y-auto">
        {hits.map((c) => (
          <li key={c.code}><button onClick={() => setPick(c)} className={`w-full flex justify-between px-4 py-2.5 text-sm text-start ${pick?.code === c.code ? 'bg-pen-wash text-pen' : 'hover:bg-paper-raised'}`}><span>{c.name}</span><span className="num text-ink-faint">{c.code}</span></button></li>
        ))}
        {free && <li className="px-4 py-3 text-sm text-ink-soft">Not in the list. Saving records “{q}” as free text, without a code.</li>}
      </ul>
      <div className="grid grid-cols-2 gap-4 mt-5">
        <Field label="Onset date"><input type="date" className="field" value={onset} onChange={(e) => setOnset(e.target.value)} /></Field>
        <Field label="Status"><select className="field" value={status} onChange={(e) => setStatus(e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></Field>
      </div>
    </Drawer>
  );
}

export default function ConditionsTab({ p, state, user, dispatch }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('active');
  const all = state.conditions.filter((c) => c.patientId === p.id);
  const list = all.filter((c) => (tab === 'all' ? true : c.status === tab));
  const edit = can(user, 'chart.write');
  return (
    <div>
      <SectionHead title="Conditions" sub="The problem list, coded in ICD-10.">
        {edit && <button className="btn-pen" onClick={() => setOpen(true)}><Icon name="plus" className="h-4 w-4" />Record condition</button>}
      </SectionHead>
      <Card pad={false}>
        <Tabs className="px-3" value={tab} onChange={setTab} tabs={[['active', 'Active', all.filter((c) => c.status === 'active').length], ['inactive', 'Inactive', all.filter((c) => c.status === 'inactive').length], ['all', 'All', all.length]]} />
        {!list.length ? <Empty icon="heart" title="Nothing here">{tab === 'active' ? 'No active conditions recorded.' : 'No conditions in this view.'}</Empty> : (
          <table className="tbl">
            <thead><tr><th>Condition</th><th>Code</th><th className="hidden sm:table-cell">Onset</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium">{c.name}{c.by && <span className="block text-xs text-ink-faint font-normal">{c.by}</span>}</td>
                  <td className="num text-ink-soft">{c.code || '—'}</td>
                  <td className="hidden sm:table-cell num text-ink-soft">{c.onset}{c.resolved && <span className="block text-xs">Resolved {c.resolved}</span>}</td>
                  <td><span className={c.status === 'active' ? 'badge-green' : 'badge-gray'}>{c.status === 'active' ? 'Active' : 'Inactive'}</span></td>
                  <td className="text-end">{edit && <button className="text-sm link" onClick={() => dispatch({ type: 'setCondition', id: c.id, status: c.status === 'active' ? 'inactive' : 'active' })}>{c.status === 'active' ? 'Mark inactive' : 'Make active'}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {open && <AddCondition onClose={() => setOpen(false)} onSave={(c) => { dispatch({ type: 'addCondition', condition: { ...c, patientId: p.id } }); setOpen(false); }} />}
    </div>
  );
}

const SEV = { severe: 'badge-red', moderate: 'badge-amber', mild: 'badge-gray', unknown: 'badge-gray' };

function AllergyForm({ initial, onClose, onSave }) {
  const [a, setA] = useState(initial || { category: 'drug', allergen: '', severity: 'moderate', reactions: [], note: '' });
  return (
    <Drawer title={initial ? `Edit allergy: ${initial.allergen}` : 'Record an allergy'} onClose={onClose}
      footer={<><button className="btn-pen" disabled={!a.allergen} onClick={() => onSave(a)}>Save</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <fieldset><legend className="text-sm text-ink-soft">Category</legend>
        <div className="mt-1 flex gap-2">{Object.keys(ALLERGENS).map((c) => <button key={c} type="button" onClick={() => setA({ ...a, category: c, allergen: initial ? a.allergen : '' })} className={`btn-sm btn ${a.category === c ? 'bg-pen text-white' : 'btn-line'} capitalize`}>{c}</button>)}</div>
      </fieldset>
      <div className="mt-5"><Field label="Allergen">
        <input list="allergen-list" className="field" value={a.allergen} disabled={Boolean(initial)} onChange={(e) => setA({ ...a, allergen: e.target.value })} placeholder="Pick or type" />
        <datalist id="allergen-list">{ALLERGENS[a.category].map((x) => <option key={x} value={x} />)}</datalist>
      </Field></div>
      <fieldset className="mt-5"><legend className="text-sm text-ink-soft">Severity</legend>
        <div className="mt-1 grid grid-cols-3 gap-2">{['mild', 'moderate', 'severe'].map((s) => <button key={s} type="button" onClick={() => setA({ ...a, severity: s })} className={`btn btn-sm capitalize ${a.severity === s ? (s === 'severe' ? 'bg-triage-emergency text-white' : 'bg-pen text-white') : 'btn-line'}`}>{s}</button>)}</div>
      </fieldset>
      <fieldset className="mt-5"><legend className="text-sm text-ink-soft">Reactions</legend>
        <div className="mt-1 flex flex-wrap gap-2">{REACTIONS.map((r) => { const on = a.reactions.includes(r); return <button key={r} type="button" aria-pressed={on} onClick={() => setA({ ...a, reactions: on ? a.reactions.filter((x) => x !== r) : [...a.reactions, r] })} className={`btn btn-sm ${on ? 'bg-pen-wash text-pen border border-pen/30' : 'btn-line'}`}>{r}</button>; })}</div>
      </fieldset>
      <div className="mt-5"><Field label="Comment"><textarea rows="3" className="field h-auto py-2" value={a.note || ''} onChange={(e) => setA({ ...a, note: e.target.value })} /></Field></div>
    </Drawer>
  );
}

export function AllergiesTab({ p, user, dispatch }) {
  const [form, setForm] = useState(null);
  const list = p.allergyDetails?.length ? p.allergyDetails : (p.allergies || []).map((n) => ({ allergen: n, category: 'drug', severity: 'unknown', reactions: [] }));
  const edit = can(user, 'chart.write');
  return (
    <div>
      <SectionHead title="Allergies" sub="Drug allergies are checked against every plan before it is signed.">
        {edit && <button className="btn-pen" onClick={() => setForm('new')}><Icon name="plus" className="h-4 w-4" />Record allergy</button>}
      </SectionHead>
      <Card pad={false}>
        {!list.length ? <Empty icon="alert" title="No known allergies">Record one when the guardian reports it, so the sign-time check can catch it.</Empty> : (
          <table className="tbl">
            <thead><tr><th>Allergen</th><th className="hidden sm:table-cell">Category</th><th>Severity</th><th className="hidden md:table-cell">Reactions</th><th /></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.allergen}>
                  <td className="font-medium">{a.allergen}{a.note && <span className="block text-xs text-ink-faint font-normal">{a.note}</span>}</td>
                  <td className="hidden sm:table-cell capitalize text-ink-soft">{a.category}</td>
                  <td><span className={`${SEV[a.severity] || 'badge-gray'} capitalize`}>{a.severity}</span></td>
                  <td className="hidden md:table-cell text-ink-soft">{a.reactions?.join(', ') || '—'}</td>
                  <td className="text-end whitespace-nowrap">{edit && <><button className="text-sm link" onClick={() => setForm(a)}>Edit</button><button className="text-sm text-ink-faint hover:text-triage-emergency ms-3" onClick={() => dispatch({ type: 'removeAllergy', patientId: p.id, allergen: a.allergen })}>Remove</button></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {form && <AllergyForm initial={form === 'new' ? null : form} onClose={() => setForm(null)} onSave={(a) => { dispatch({ type: 'saveAllergy', patientId: p.id, allergy: a }); setForm(null); }} />}
    </div>
  );
}
