import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { ageLabel } from '../lib/growth.js';
import { PageHead, NoAccess, Drawer, Empty, Avatar, Field, Icon, Tabs } from '../components/ui.jsx';
import { patientFlags } from './chart/Banner.jsx';

// Patient lists: named groups of patients a team follows, private or shared.
export default function PatientLists() {
  const { id } = useParams();
  const nav = useNavigate();
  const { state, dispatch, user } = useStore();
  const [tab, setTab] = useState('all');
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState({ name: '', description: '', shared: false });
  const [adding, setAdding] = useState('');
  if (!can(user, 'list.manage')) return <NoAccess />;
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const visible = state.lists.filter((l) => l.owner === user.uid || l.shared);
  const shown = visible.filter((l) => (tab === 'mine' ? l.owner === user.uid : tab === 'shared' ? l.shared : true));
  const list = id && state.lists.find((l) => l.id === id);

  if (list) {
    const pts = list.patientIds.map((x) => byId[x]).filter(Boolean);
    const options = state.patients.filter((p) => !p.mergedInto && !list.patientIds.includes(p.id));
    return (
      <div className="pb-24">
        <PageHead eyebrow={<Link to="/lists" className="hover:text-pen">Patient lists</Link>} title={list.name} sub={list.description || `${pts.length} patients`}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (adding) { dispatch({ type: 'addToList', listId: list.id, patientId: adding }); setAdding(''); } }}>
            <select className="field h-10 w-56" value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Patient to add"><option value="">Add a patient…</option>{options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <button className="btn-pen" disabled={!adding}>Add</button>
          </form>
          {list.owner === user.uid && <button className="btn-ghost" onClick={() => { dispatch({ type: 'deleteList', listId: list.id }); nav('/lists'); }}>Delete list</button>}
        </PageHead>
        <div className="px-5 md:px-8">
          <div className="card overflow-x-auto">
            {!pts.length ? <Empty icon="list" title="This list is empty">Add patients here, or from the Actions menu on any chart.</Empty> : (
              <table className="tbl"><thead><tr><th>Patient</th><th className="hidden md:table-cell">Flags</th><th className="hidden sm:table-cell">Guardian</th><th /></tr></thead>
                <tbody>{pts.map((p) => (
                  <tr key={p.id}>
                    <td><Link to={`/patients/${p.id}`} className="flex items-center gap-3"><Avatar name={p.name} size={32} /><span><span className="block font-medium hover:text-pen">{p.name}</span><span className="block text-xs text-ink-faint num">{p.mrn} · {ageLabel(p.dob)}</span></span></Link></td>
                    <td className="hidden md:table-cell"><div className="flex flex-wrap gap-1">{patientFlags(p, state).slice(0, 3).map((x) => <span key={x.text} className={{ red: 'badge-red', amber: 'badge-amber', pen: 'badge-pen', gray: 'badge-gray' }[x.tone]}>{x.text}</span>)}</div></td>
                    <td className="hidden sm:table-cell text-ink-soft">{p.guardian}</td>
                    <td className="text-end"><button className="text-sm text-ink-faint hover:text-triage-emergency" onClick={() => dispatch({ type: 'removeFromList', listId: list.id, patientId: p.id })}>Remove</button></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-24">
      <PageHead eyebrow="Insight" title="Patient lists" sub="Groups of patients your team follows.">
        <button className="btn-pen" onClick={() => setCreating(true)}><Icon name="plus" className="h-4 w-4" />New list</button>
      </PageHead>
      <div className="px-5 md:px-8">
        <Tabs value={tab} onChange={setTab} tabs={[['all', 'All', visible.length], ['mine', 'Mine', visible.filter((l) => l.owner === user.uid).length], ['shared', 'Shared', visible.filter((l) => l.shared).length]]} />
        {!shown.length ? <div className="card mt-4"><Empty icon="list" title="No lists yet" /></div> : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((l) => (
              <Link key={l.id} to={`/lists/${l.id}`} className="card p-5 hover:border-pen/40 hover:shadow-pop transition-shadow">
                <div className="flex items-start justify-between gap-2"><span className="font-medium">{l.name}</span><span className={l.shared ? 'badge-pen' : 'badge-gray'}>{l.shared ? 'Shared' : 'Private'}</span></div>
                {l.description && <p className="text-sm text-ink-soft mt-1">{l.description}</p>}
                <div className="mt-4 flex items-center">
                  <div className="flex -space-x-2 rtl:space-x-reverse">{l.patientIds.slice(0, 5).map((x) => byId[x] && <span key={x} className="ring-2 ring-paper-sheet rounded-full"><Avatar name={byId[x].name} size={28} /></span>)}</div>
                  <span className="ms-3 text-sm text-ink-soft num">{l.patientIds.length} patient{l.patientIds.length === 1 ? '' : 's'}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
      {creating && (
        <Drawer title="New patient list" onClose={() => setCreating(false)} footer={<><button className="btn-pen" disabled={!f.name.trim()} onClick={() => { dispatch({ type: 'createList', list: { ...f, name: f.name.trim() } }); setCreating(false); setF({ name: '', description: '', shared: false }); }}>Create</button><button className="btn-line" onClick={() => setCreating(false)}>Cancel</button></>}>
          <div className="space-y-4">
            <Field label="Name"><input autoFocus className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Description"><input className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.shared} onChange={(e) => setF({ ...f, shared: e.target.checked })} />Share with everyone at this clinic</label>
          </div>
        </Drawer>
      )}
    </div>
  );
}
