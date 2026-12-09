import React, { useState } from 'react';
import { can } from '../../lib/access.js';
import { label, allFields } from '../../lib/templateEngine.js';
import { immunizationStatus, SCHEDULE, NAMES, dosesGiven } from '../../lib/immunization.js';
import { orderLine, testById, resultFlags } from '../../lib/orders.js';
import { PROGRAMS, VISIT_TYPES, LOCATIONS, NOTE_TYPES, CONDITIONS } from '../../demo/catalog.js';
import { Card, Drawer, Empty, Icon, Field, Tabs, fmtDate, fmtDateTime, fmtTime } from '../../components/ui.jsx';
import ped from '../../templates/pediatrics.v1.json';
import { SectionHead } from './common.jsx';
import PrintSheet, { printSheet, SheetSection } from '../../components/PrintSheet.jsx';

const F = Object.fromEntries(allFields(ped).map((f) => [f.id, f]));
const optLabel = (fieldId, v) => label(F[fieldId]?.options?.find((o) => o.value === v)?.label, 'en') || v;

// ---------- Visits: everything that happened on each occasion ----------
export function VisitsTab({ p, state }) {
  const visits = state.visits.filter((v) => v.patientId === p.id).sort((a, b) => b.start - a.start);
  const within = (v, at) => at >= v.start - 6e4 && at <= (v.end || Date.now()) + 6e4;
  const day = (d) => new Date(d).getTime();
  const [openId, setOpenId] = useState(visits[0]?.id);
  const [sheetV, setSheetV] = useState(null);
  // Encounters before visits existed carry only a date: place them by day.
  const loose = state.encounters.filter((e) => e.patientId === p.id && !visits.some((v) => new Date(v.start).toISOString().slice(0, 10) === e.date));
  return (
    <div>
      <SectionHead title="Visits" sub="Each visit with its forms, vitals, orders and notes." />
      {!visits.length && !loose.length ? <Card><Empty icon="calendar" title="No visits yet" /></Card> : (
        <ol className="space-y-3">
          {visits.map((v) => {
            const enc = state.encounters.filter((e) => e.patientId === p.id && (e.visitId === v.id || new Date(v.start).toISOString().slice(0, 10) === e.date));
            const vit = state.vitals.filter((x) => x.patientId === p.id && within(v, x.at));
            const ord = state.orders.filter((o) => o.patientId === p.id && (o.visitId === v.id || within(v, o.at)));
            const notes = state.notes.filter((n) => n.patientId === p.id && within(v, n.at));
            const open = openId === v.id;
            const n = enc.length + vit.length + ord.length + notes.length;
            return (
              <li key={v.id} className="card">
                <button className="w-full flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-start" onClick={() => setOpenId(open ? null : v.id)} aria-expanded={open}>
                  <Icon name="chevron" className={`h-4 w-4 text-ink-faint transition-transform ${open ? 'rotate-90' : 'rtl:rotate-180'}`} />
                  <span className="font-medium">{fmtDate(v.start)}</span>
                  <span className={v.type === 'emergency' ? 'badge-red' : v.type === 'inpatient' ? 'badge-pen' : 'badge-gray'}>{VISIT_TYPES.find((x) => x.id === v.type)?.name}</span>
                  <span className="text-sm text-ink-soft">{LOCATIONS.find((l) => l.id === v.locationId)?.name}</span>
                  <span className="text-sm text-ink-faint num ms-auto">{fmtTime(v.start)} – {v.end ? fmtTime(v.end) : 'now'} · {n} item{n === 1 ? '' : 's'}</span>
                </button>
                {open && (
                  <div className="border-t border-rule px-5 py-4 space-y-4 text-sm">
                    {!n && <p className="text-ink-faint">Nothing recorded in this visit yet.</p>}
                    {enc.map((e) => (
                      <div key={e.id}><div className="eyebrow">Visit form · {e.by}</div>
                        <div className="mt-1 font-medium">{(e.values.classification || []).map((c) => optLabel('classification', c)).join(', ') || 'Visit'}</div>
                        {e.values.plan && <p className="text-ink-soft mt-0.5">{e.values.plan}</p>}
                      </div>
                    ))}
                    {vit.length > 0 && <div><div className="eyebrow">Vitals</div>{vit.map((x) => <p key={x.id} className="num text-ink-soft mt-0.5">{fmtTime(x.at)} · {[['temp', '°C'], ['hr', '/min HR'], ['rr', '/min RR'], ['spo2', '% SpO₂'], ['weight', 'kg']].filter(([k]) => x[k] != null).map(([k, u]) => `${x[k]} ${u}`).join(' · ')}</p>)}</div>}
                    {ord.length > 0 && <div><div className="eyebrow">Orders</div><ul className="mt-0.5 space-y-0.5">{ord.map((o) => <li key={o.id} className="text-ink-soft">{orderLine(o)}</li>)}</ul></div>}
                    {notes.map((x) => <div key={x.id}><div className="eyebrow">{x.type} · {x.by}</div><p className="mt-0.5 whitespace-pre-wrap">{x.text}</p></div>)}
                    {n > 0 && <div><button className="btn-line btn-sm" onClick={() => { setSheetV({ v, enc, vit, ord, notes }); printSheet(); }}>Print visit summary</button></div>}
                  </div>
                )}
              </li>
            );
          })}
          {loose.map((e) => (
            <li key={e.id} className="card px-5 py-3.5 text-sm"><span className="font-medium">{e.date}</span> <span className="text-ink-soft">· {(e.values.classification || []).map((c) => optLabel('classification', c)).join(', ') || 'Visit'} · {e.by}</span></li>
          ))}
        </ol>
      )}
      {sheetV && (
        <PrintSheet title="Visit summary" patient={p} sub={`${fmtDate(sheetV.v.start)} · ${VISIT_TYPES.find((x) => x.id === sheetV.v.type)?.name || ''}`}>
          {sheetV.enc.map((e) => (
            <SheetSection key={e.id} title={(e.values.classification || []).map((c) => optLabel('classification', c)).join(', ') || 'Visit'}>
              {e.values.main_complaint && <p><b>Complaint:</b> {e.values.main_complaint}</p>}
              {e.values.plan && <p><b>Plan:</b> {e.values.plan}</p>}
              <p>Signed by {e.by}</p>
            </SheetSection>
          ))}
          {sheetV.vit.length > 0 && <SheetSection title="Vitals">{sheetV.vit.map((x) => <p key={x.id}>{fmtTime(x.at)} · {[['temp', '°C'], ['hr', '/min HR'], ['rr', '/min RR'], ['spo2', '% SpO₂'], ['weight', 'kg'], ['height', 'cm'], ['muac', 'mm MUAC']].filter(([k]) => x[k] != null).map(([k, u]) => `${x[k]} ${u}`).join(' · ')}</p>)}</SheetSection>}
          {sheetV.ord.length > 0 && <SheetSection title="Orders"><ul>{sheetV.ord.map((o) => <li key={o.id}>{orderLine(o)}</li>)}</ul></SheetSection>}
          {sheetV.notes.map((x) => <SheetSection key={x.id} title={`${x.type} · ${x.by}`}><p>{x.text}</p></SheetSection>)}
        </PrintSheet>
      )}
    </div>
  );
}

// ---------- Immunizations ----------
export function ImmunizationsTab({ p, state, user, dispatch }) {
  const [give, setGive] = useState(null);
  const given = dosesGiven(p, state.encounters);
  const status = immunizationStatus(p, state.encounters);
  const born = new Date(p.dob).getTime();
  const log = state.vaccineLog.filter((x) => x.patientId === p.id);
  const write = can(user, 'vitals.write') || can(user, 'chart.write');
  return (
    <div>
      <SectionHead title="Immunizations" sub="Demo WHO-style schedule. Confirm against the national EPI schedule before use." />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Vaccine</th>{[1, 2, 3, 4].map((d) => <th key={d} className="text-center">Dose {d}</th>)}</tr></thead>
              <tbody>
                {Object.keys(NAMES).map((v) => {
                  const doses = SCHEDULE.filter((s) => s.vaccine === v);
                  return (
                    <tr key={v}>
                      <td className="font-medium">{NAMES[v]}</td>
                      {[1, 2, 3, 4].map((d) => {
                        const s = doses.find((x) => x.dose === d);
                        if (!s) return <td key={d} />;
                        const done = (given[v] || 0) >= d;
                        const st = status.find((x) => x.vaccine === v && x.dose === d);
                        return (
                          <td key={d} className="text-center">
                            {done ? <span className="badge-green"><Icon name="check" className="h-3 w-3" />Given</span>
                              : st ? <button disabled={!write || st.status === 'upcoming'} onClick={() => setGive({ vaccine: v, dose: d })} className={`${st.status === 'overdue' ? 'badge-red' : st.status === 'due' ? 'badge-amber' : 'badge-gray'} ${write && st.status !== 'upcoming' ? 'hover:ring-2 ring-pen/30 cursor-pointer' : ''}`}>{st.status === 'upcoming' ? fmtDate(born + s.weeks * 7 * 864e5) : st.status === 'overdue' ? 'Overdue' : 'Due now'}</button>
                              : <span className="text-xs text-ink-faint">{fmtDate(born + s.weeks * 7 * 864e5)}</span>}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Given at this clinic" pad={false}>
          {!log.length ? <Empty icon="syringe">Tap a due or overdue dose to record it.</Empty> : <ul className="divide-y divide-rule">{log.map((x) => <li key={x.id} className="px-5 py-2.5 text-sm"><span className="font-medium">{NAMES[x.vaccine]} {x.dose}</span> <span className="text-ink-faint num">· {x.date}{x.lot ? ` · lot ${x.lot}` : ''}</span><span className="block text-xs text-ink-faint">{x.by}</span></li>)}</ul>}
        </Card>
      </div>
      {give && <GiveVaccine v={give} onClose={() => setGive(null)} onSave={(x) => { dispatch({ type: 'giveVaccine', patientId: p.id, ...give, ...x }); setGive(null); }} />}
    </div>
  );
}

function GiveVaccine({ v, onClose, onSave }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [lot, setLot] = useState('');
  return (
    <Drawer title={`Record ${NAMES[v.vaccine]} dose ${v.dose}`} onClose={onClose} footer={<><button className="btn-pen" onClick={() => onSave({ date, lot })}>Save</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <div className="grid grid-cols-2 gap-4"><Field label="Date given"><input type="date" className="field" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} /></Field><Field label="Lot number"><input className="field" value={lot} onChange={(e) => setLot(e.target.value)} /></Field></div>
    </Drawer>
  );
}

// ---------- Programmes ----------
export function ProgramsTab({ p, state, user, dispatch }) {
  const [enrolling, setEnrolling] = useState(false);
  const [f, setF] = useState({ programId: PROGRAMS[0].id, enrolled: new Date().toISOString().slice(0, 10) });
  const [ending, setEnding] = useState(null);
  const list = state.enrollments.filter((e) => e.patientId === p.id);
  const write = can(user, 'program.manage');
  const activeIds = list.filter((e) => !e.completed).map((e) => e.programId);
  return (
    <div>
      <SectionHead title="Programmes" sub="Care programmes with their workflow state and outcome.">
        {write && <button className="btn-pen" onClick={() => setEnrolling(true)}><Icon name="plus" className="h-4 w-4" />Enrol</button>}
      </SectionHead>
      {!list.length ? <Card><Empty icon="program" title="Not enrolled in any programme" /></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((e) => {
            const g = PROGRAMS.find((x) => x.id === e.programId);
            const idx = g.states.indexOf(e.state);
            return (
              <div key={e.id} className="card p-5">
                <div className="flex items-start justify-between gap-3"><div><div className="font-medium">{g.name}</div><div className="text-xs text-ink-faint num mt-0.5">Enrolled {e.enrolled}{e.completed ? ` · completed ${e.completed}` : ''}</div></div><span className={e.completed ? 'badge-gray' : 'badge-green'}>{e.completed ? e.outcome : 'Active'}</span></div>
                <ol className="mt-4 flex items-center gap-1">
                  {g.states.map((s, i) => (
                    <li key={s} className="flex-1">
                      <button disabled={!write || Boolean(e.completed)} onClick={() => dispatch({ type: 'programState', id: e.id, state: s })} className="w-full text-start group">
                        <span className={`block h-1.5 rounded-full ${i <= idx ? 'bg-pen' : 'bg-paper-grid'} ${write && !e.completed ? 'group-hover:bg-pen/60' : ''}`} />
                        <span className={`block text-[11px] mt-1.5 truncate ${i === idx ? 'text-pen font-medium' : 'text-ink-faint'}`}>{s}</span>
                      </button>
                    </li>
                  ))}
                </ol>
                {write && !e.completed && (ending === e.id
                  ? <div className="mt-4 flex flex-wrap gap-2">{g.outcomes.map((o) => <button key={o} className="btn-line btn-sm" onClick={() => { dispatch({ type: 'completeProgram', id: e.id, outcome: o }); setEnding(null); }}>{o}</button>)}<button className="btn-ghost btn-sm" onClick={() => setEnding(null)}>Cancel</button></div>
                  : <button className="mt-4 text-sm link" onClick={() => setEnding(e.id)}>Record outcome</button>)}
              </div>
            );
          })}
        </div>
      )}
      {enrolling && (
        <Drawer title="Enrol in a programme" sub={p.name} onClose={() => setEnrolling(false)} footer={<><button className="btn-pen" disabled={activeIds.includes(f.programId)} onClick={() => { const g = PROGRAMS.find((x) => x.id === f.programId); dispatch({ type: 'enroll', enrollment: { patientId: p.id, programId: f.programId, enrolled: f.enrolled, state: g.states[0] } }); setEnrolling(false); }}>Enrol</button><button className="btn-line" onClick={() => setEnrolling(false)}>Cancel</button></>}>
          <div className="space-y-4">
            <Field label="Programme"><select className="field" value={f.programId} onChange={(e) => setF({ ...f, programId: e.target.value })}>{PROGRAMS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
            {activeIds.includes(f.programId) && <p className="text-sm text-triage-priority">Already enrolled in this programme.</p>}
            <Field label="Date enrolled"><input type="date" className="field" value={f.enrolled} onChange={(e) => setF({ ...f, enrolled: e.target.value })} /></Field>
          </div>
        </Drawer>
      )}
    </div>
  );
}

// ---------- Notes ----------
export function NotesTab({ p, state, user, dispatch }) {
  const [writing, setWriting] = useState(false);
  const [n, setN] = useState({ type: NOTE_TYPES[0], text: '', diagnoses: [] });
  const list = state.notes.filter((x) => x.patientId === p.id).sort((a, b) => b.at - a.at);
  const write = can(user, 'vitals.write') || can(user, 'chart.write');
  const conds = state.conditions.filter((c) => c.patientId === p.id && c.status === 'active');
  return (
    <div>
      <SectionHead title="Notes" sub="Visit, progress and nursing notes. Notes cannot be edited once saved.">
        {write && <button className="btn-pen" onClick={() => setWriting(true)}><Icon name="plus" className="h-4 w-4" />Write note</button>}
      </SectionHead>
      {!list.length ? <Card><Empty icon="note" title="No notes yet" /></Card> : (
        <ol className="space-y-3">{list.map((x) => (
          <li key={x.id} className="card p-5">
            <div className="flex flex-wrap items-baseline gap-x-3"><span className="badge-pen">{x.type}</span><span className="text-sm text-ink-soft">{x.by}</span><span className="text-xs text-ink-faint num ms-auto">{fmtDateTime(x.at)}</span></div>
            <p className="mt-3 text-[14.5px] leading-relaxed whitespace-pre-wrap">{x.text}</p>
            {x.diagnoses?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{x.diagnoses.map((d) => <span key={d} className="badge-gray num">{d} {CONDITIONS.find((c) => c.code === d)?.name}</span>)}</div>}
          </li>
        ))}</ol>
      )}
      {writing && (
        <Drawer title="Write a note" sub={p.name} onClose={() => setWriting(false)} width="max-w-xl" footer={<><button className="btn-pen" disabled={n.text.trim().length < 3} onClick={() => { dispatch({ type: 'addNote', note: { ...n, patientId: p.id } }); setWriting(false); setN({ type: NOTE_TYPES[0], text: '', diagnoses: [] }); }}>Save note</button><button className="btn-line" onClick={() => setWriting(false)}>Cancel</button></>}>
          <div className="space-y-4">
            <Field label="Type"><select className="field" value={n.type} onChange={(e) => setN({ ...n, type: e.target.value })}>{NOTE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Note"><textarea autoFocus rows="9" className="field h-auto py-2 leading-relaxed" value={n.text} onChange={(e) => setN({ ...n, text: e.target.value })} placeholder="Subjective, findings, assessment, plan" /></Field>
            {conds.length > 0 && <fieldset><legend className="text-sm text-ink-soft">Link to conditions</legend><div className="mt-1 flex flex-wrap gap-2">{conds.map((c) => { const on = n.diagnoses.includes(c.code); return <button key={c.id} type="button" aria-pressed={on} onClick={() => setN({ ...n, diagnoses: on ? n.diagnoses.filter((d) => d !== c.code) : [...n.diagnoses, c.code] })} className={`btn btn-sm ${on ? 'bg-pen-wash text-pen border border-pen/30' : 'btn-line'}`}>{c.name}</button>; })}</div></fieldset>}
          </div>
        </Drawer>
      )}
    </div>
  );
}

// ---------- Attachments ----------
const MAX = 1.5e6;
export function AttachmentsTab({ p, state, user, dispatch }) {
  const [err, setErr] = useState('');
  const [view, setView] = useState(null);
  const list = state.attachments.filter((x) => x.patientId === p.id && !x.voided);
  const write = can(user, 'vitals.write') || can(user, 'chart.write');
  const onFile = (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    if (file.size > MAX) { setErr('That file is over 1.5 MB. The demo keeps files in this browser, so it takes small ones only.'); return; }
    if (!/^image\/|application\/pdf/.test(file.type)) { setErr('Add an image or a PDF.'); return; }
    setErr('');
    const r = new FileReader();
    r.onload = () => dispatch({ type: 'addAttachment', file: { patientId: p.id, name: file.name, mime: file.type, size: file.size, dataUrl: r.result, caption: '' } });
    r.readAsDataURL(file);
  };
  return (
    <div>
      <SectionHead title="Attachments" sub="Photos, scanned referral letters, X-rays and reports.">
        {write && <label className="btn-pen cursor-pointer"><Icon name="clip" className="h-4 w-4" />Add file<input type="file" accept="image/*,application/pdf" className="sr-only" onChange={onFile} /></label>}
      </SectionHead>
      {err && <p role="alert" className="mb-4 rounded-lg bg-tint-priority text-triage-priority text-sm px-4 py-3">{err}</p>}
      {!list.length ? <Card><Empty icon="clip" title="No attachments">Images and PDFs up to 1.5 MB in the demo. In production files go to Cloud Storage.</Empty></Card> : (
        <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {list.map((f) => (
            <figure key={f.id} className="card overflow-hidden">
              <button className="block w-full aspect-[4/3] bg-paper-grid" onClick={() => setView(f)}>
                {f.mime.startsWith('image/') ? <img src={f.dataUrl} alt={f.name} className="w-full h-full object-cover" /> : <span className="h-full grid place-items-center text-ink-faint"><Icon name="report" className="h-10 w-10" /></span>}
              </button>
              <figcaption className="px-3 py-2 text-sm"><div className="truncate font-medium">{f.name}</div><div className="text-xs text-ink-faint flex justify-between"><span>{fmtDate(f.at)}</span>{write && <button className="hover:text-triage-emergency" onClick={() => dispatch({ type: 'voidAttachment', id: f.id })}>Remove</button>}</div></figcaption>
            </figure>
          ))}
        </div>
      )}
      {view && (
        <div className="fixed inset-0 z-50 bg-ink/70 grid place-items-center p-6" onClick={() => setView(null)}>
          {view.mime.startsWith('image/') ? <img src={view.dataUrl} alt={view.name} className="max-h-full max-w-full rounded-lg shadow-pop" /> : <iframe title={view.name} src={view.dataUrl} className="w-full max-w-3xl h-[85vh] bg-white rounded-lg" />}
        </div>
      )}
    </div>
  );
}

// ---------- Appointments ----------
export function AppointmentsTab({ p, state }) {
  const list = state.appointments.filter((a) => a.patientId === p.id).sort((a, b) => b.at - a.at);
  return (
    <div>
      <SectionHead title="Appointments" />
      <Card pad={false}>{!list.length ? <Empty icon="calendar" title="No appointments" /> : (
        <table className="tbl"><thead><tr><th>When</th><th>Reason</th><th className="hidden sm:table-cell">With</th><th>Status</th></tr></thead>
          <tbody>{list.map((a) => <tr key={a.id}><td className="num whitespace-nowrap">{fmtDateTime(a.at)}</td><td>{a.reason || '—'}</td><td className="hidden sm:table-cell text-ink-soft">{a.clinician}</td><td><span className={a.status === 'arrived' ? 'badge-green' : 'badge-gray'}>{a.status === 'arrived' ? 'Arrived' : 'Booked'}</span></td></tr>)}</tbody>
        </table>
      )}</Card>
    </div>
  );
}

// ---------- Summary helpers used by the summary page ----------
export const recentResults = (state, pid, n = 4) => state.results.filter((r) => r.patientId === pid).sort((a, b) => b.at - a.at).slice(0, n).map((r) => ({ r, t: testById(r.testId), flags: resultFlags(testById(r.testId), r.values) }));
