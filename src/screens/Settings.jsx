import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { ROLES, ROLE_ACTIONS, can } from '../lib/access.js';
import { validateTemplate, allFields, label, codeOf } from '../lib/templateEngine.js';
import { PageHead, Tabs, Empty, Avatar, Field, Icon, Drawer, fmtDateTime } from '../components/ui.jsx';
import VisitForm from '../components/VisitForm.jsx';
import ped from '../templates/pediatrics.v1.json';
import { LOCATIONS, LAB_TESTS, DRUGS, CONDITIONS, WARDS, PROGRAMS, VISIT_TYPES } from '../demo/catalog.js';
import { prodSignOut } from '../lib/firestoreSync.js';
import { setProductionMode } from '../lib/production.js';

const GROUPS = [
  ['Patients', ['patient.register', 'patient.readNames', 'patient.merge']],
  ['Visits and chart', ['visit.manage', 'triage.write', 'vitals.write', 'note.write', 'note.sign', 'note.readAll', 'chart.write', 'program.manage']],
  ['Orders', ['order.write', 'lab.work', 'lab.read', 'pharmacy.dispense', 'stock.manage']],
  ['Clinic flow and wards', ['queue.checkIn', 'queue.callNext', 'queue.manage', 'appointment.book', 'slots.manage', 'ward.admit', 'ward.manage']],
  ['Templates', ['template.propose', 'template.publish']],
  ['Insight', ['dashboard.operations', 'dashboard.clinical', 'dashboard.aggregates', 'list.manage', 'reports.run']],
  ['Admin', ['users.manageRoles', 'share.create', 'audit.readPatient', 'admin.system']],
];

// The concept dictionary: every coded thing the app records, in one place.
function concepts() {
  const out = [];
  for (const f of allFields(ped)) {
    out.push({ name: label(f.label, 'en'), ar: label(f.label, 'ar'), cls: f.type === 'number' ? 'Numeric' : f.type === 'multi' || f.type === 'choice' ? 'Question' : f.type === 'computed' ? 'Computed' : 'Text', system: f.code?.system || '', code: f.code?.value || '', unit: f.unit || '', source: 'Pediatric form' });
    for (const o of f.options || []) out.push({ name: label(o.label, 'en'), ar: label(o.label, 'ar'), cls: f.id === 'classification' ? 'Diagnosis' : 'Answer', system: o.code?.system || '', code: o.code?.value || '', unit: '', source: label(f.label, 'en') });
  }
  for (const t of LAB_TESTS) { out.push({ name: t.name, cls: 'Lab test', system: 'LOINC', code: t.loinc, unit: '', source: 'Lab' }); for (const a of t.analytes) out.push({ name: a.name, cls: a.answers ? 'Coded result' : 'Numeric result', system: a.loinc ? 'LOINC' : '', code: a.loinc || '', unit: a.unit || '', source: t.name, range: a.range }); }
  for (const d of DRUGS) out.push({ name: `${d.name} (${d.form})`, cls: 'Drug', system: d.atc ? 'ATC' : '', code: d.atc, unit: d.unit, source: 'Formulary' });
  for (const c of CONDITIONS) out.push({ name: c.name, cls: 'Diagnosis', system: 'ICD-10', code: c.code, unit: '', source: 'Problem list' });
  return out;
}

export default function Settings() {
  const { t } = useTranslation();
  const { tab: tabParam } = useParams();
  const nav = useNavigate();
  const { state, dispatch, staff, user } = useStore();
  const tab = tabParam || 'roles';
  const who = Object.fromEntries(staff.map((s) => [s.uid, s.name]));
  return (
    <div className="pb-24">
      <PageHead eyebrow="System" title={t('settings')} sub="How the clinic is set up: who can do what, what is recorded, and where.">
        <button className="btn-line" onClick={() => dispatch({ type: 'reset' })}>مسح البيانات المحلية</button>
      </PageHead>
      <div className="px-5 md:px-8">
        <Tabs value={tab} onChange={(t) => nav(`/settings/${t}`)} tabs={[['clinics', 'عياداتي'], ['roles', 'Roles and permissions'], ['concepts', 'Concept dictionary'], ['forms', 'Form builder'], ['locations', 'Locations'], ['providers', 'Providers'], ['audit', 'Audit log'], ['system', 'System']]} />
      </div>
      <div className="px-5 md:px-8 mt-5">
        {tab === 'roles' && <Roles />}
        {tab === 'concepts' && <Concepts />}
        {tab === 'forms' && <FormBuilder user={user} dispatch={dispatch} />}
        {tab === 'locations' && <Locations />}
        {tab === 'providers' && <Providers staff={staff} />}
        {tab === 'audit' && (
          <section className="card">
            <div className="card-head"><h2 className="card-title">Audit log, this browser</h2><span className="text-xs text-ink-faint">In production a server function writes this and nobody can edit it.</span></div>
            {!state.audit.length ? <Empty icon="shield" title="Nothing yet">Open a patient to see the first entry.</Empty> : (
              <div className="overflow-x-auto max-h-[60vh]"><table className="tbl"><thead><tr><th>When</th><th>Who</th><th>What</th><th className="hidden md:table-cell">Record</th></tr></thead>
                <tbody>{state.audit.slice(0, 200).map((a, i) => <tr key={i}><td className="num text-ink-soft whitespace-nowrap">{fmtDateTime(a.at)}</td><td>{who[a.who]}</td><td>{a.what}</td><td className="hidden md:table-cell text-xs text-ink-faint num">{a.target}</td></tr>)}</tbody></table></div>
            )}
          </section>
        )}
        {tab === 'clinics' && <Clinics state={state} dispatch={dispatch} />}
        {tab === 'system' && <System state={state} dispatch={dispatch} />}
      </div>
    </div>
  );
}

function Roles() {
  return (
    <section className="card overflow-x-auto">
      <div className="card-head"><h2 className="card-title">What each role can do</h2><span className="text-xs text-ink-faint">The database rules enforce the same table.</span></div>
      <table className="tbl min-w-[860px]">
        <thead><tr><th>Permission</th>{ROLES.map((r) => <th key={r} className="text-center capitalize">{r.replace('_', ' ')}</th>)}</tr></thead>
        <tbody>
          {GROUPS.map(([g, acts]) => (
            <React.Fragment key={g}>
              <tr><td colSpan={ROLES.length + 1} className="!bg-paper-raised font-medium text-[13px]">{g}</td></tr>
              {acts.map((a) => (
                <tr key={a}>
                  <td className="text-ink-soft">{a.replace('.', ': ').replace(/([A-Z])/g, ' $1').toLowerCase()}</td>
                  {ROLES.map((r) => <td key={r} className="text-center">{ROLE_ACTIONS[r][a] ? <span className="inline-grid place-items-center h-5 w-5 rounded-full bg-pen-wash text-pen" aria-label="allowed"><Icon name="check" className="h-3 w-3" /></span> : <span className="text-ink-faint/50" aria-label="not allowed">–</span>}</td>)}
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Concepts() {
  const all = useMemo(concepts, []);
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('');
  const classes = [...new Set(all.map((c) => c.cls))];
  const rows = all.filter((c) => (!cls || c.cls === cls) && (!q || `${c.name} ${c.ar || ''} ${c.code}`.toLowerCase().includes(q.toLowerCase())));
  const coded = all.filter((c) => c.code).length;
  return (
    <section className="card">
      <div className="card-head flex-wrap">
        <div><h2 className="card-title">Concept dictionary</h2><p className="text-xs text-ink-faint">{all.length} concepts · {coded} mapped to ICD-10, LOINC or ATC</p></div>
        <div className="flex gap-2"><select className="field h-9 w-40" value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class"><option value="">All classes</option>{classes.map((c) => <option key={c}>{c}</option>)}</select><input className="field h-9 w-56" placeholder="Search name or code" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      <div className="overflow-x-auto max-h-[62vh]">
        <table className="tbl"><thead><tr><th>Concept</th><th>Class</th><th>Mapping</th><th className="hidden md:table-cell">Unit / range</th><th className="hidden lg:table-cell">Used in</th></tr></thead>
          <tbody>{rows.slice(0, 300).map((c, i) => (
            <tr key={i}><td><span className="font-medium">{c.name}</span>{c.ar && <span className="block text-xs text-ink-faint" dir="rtl" style={{ textAlign: 'start' }}>{c.ar}</span>}</td><td><span className="badge-gray">{c.cls}</span></td><td className="num">{c.code ? <span className="badge-pen">{c.system} {c.code}</span> : <span className="text-ink-faint text-xs">Not mapped</span>}</td><td className="hidden md:table-cell text-ink-soft num">{c.unit}{c.range ? ` · ${c.range[0]}–${c.range[1]}` : ''}</td><td className="hidden lg:table-cell text-ink-soft">{c.source}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

// The form builder works on a draft copy of the template. A draft is
// proposed, and a second person publishes it (the two-person rule).
function FormBuilder({ user, dispatch }) {
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify({ ...ped, version: ped.version + 1 })));
  const [sel, setSel] = useState(draft.sections[0].id);
  const [preview, setPreview] = useState(false);
  const [json, setJson] = useState(false);
  const [proposed, setProposed] = useState(false);
  const errors = validateTemplate(draft);
  const sec = draft.sections.find((s) => s.id === sel);
  const upd = (fn) => setDraft((d) => { const n = JSON.parse(JSON.stringify(d)); fn(n); return n; });
  const field = (fid, fn) => upd((d) => { const f = d.sections.find((s) => s.id === sel).fields.find((x) => x.id === fid); fn(f); });
  const addField = (type) => upd((d) => { const s = d.sections.find((x) => x.id === sel); let n = 1; while (allFields(d).some((f) => f.id === `new_${type}_${n}`)) n++; s.fields.push({ id: `new_${type}_${n}`, type, label: { en: `New ${type} question`, ar: 'سؤال جديد' }, ...(type === 'choice' ? { options: [{ value: 'yes', label: { en: 'Yes', ar: 'نعم' } }, { value: 'no', label: { en: 'No', ar: 'لا' } }] } : {}), ...(type === 'number' ? { unit: '' } : {}) }); });
  const move = (i, dir) => upd((d) => { const f = d.sections.find((s) => s.id === sel).fields; const j = i + dir; if (j < 0 || j >= f.length) return; [f[i], f[j]] = [f[j], f[i]]; });
  const edit = can(user, 'template.propose');
  return (
    <div className="grid gap-6 xl:grid-cols-[220px_1fr_300px]">
      <nav className="card p-2 self-start">
        <div className="eyebrow px-3 py-2">Sections</div>
        {draft.sections.map((s) => <button key={s.id} onClick={() => setSel(s.id)} className={`w-full flex items-center justify-between rounded-lg px-3 h-9 text-sm ${sel === s.id ? 'bg-pen-wash text-pen font-medium' : 'text-ink-soft hover:bg-paper-grid'}`}><span className="truncate">{label(s.title, 'en')}</span><span className="num text-xs opacity-70">{s.fields.length}</span></button>)}
        {edit && <button className="w-full mt-1 rounded-lg px-3 h-9 text-sm text-pen hover:bg-pen-wash text-start" onClick={() => upd((d) => { const id = `section_${d.sections.length + 1}`; d.sections.push({ id, title: { en: 'New section', ar: 'قسم جديد' }, fields: [] }); setSel(id); })}>+ Add section</button>}
      </nav>
      <section className="card">
        <div className="card-head flex-wrap">
          <input className="bg-transparent font-medium text-[15px] outline-none focus:ring-2 ring-pen/20 rounded px-1 -mx-1" value={label(sec.title, 'en')} disabled={!edit} onChange={(e) => upd((d) => { d.sections.find((s) => s.id === sel).title.en = e.target.value; })} aria-label="Section title" />
          {edit && <div className="flex gap-1">{['number', 'choice', 'text', 'boolean'].map((t) => <button key={t} className="btn-line btn-sm capitalize" onClick={() => addField(t)}>+ {t}</button>)}</div>}
        </div>
        <ul className="divide-y divide-rule">
          {sec.fields.map((f, i) => (
            <li key={f.id} className="px-5 py-3 grid gap-2 md:grid-cols-[1fr_1fr_auto] items-start">
              <div><input className="field h-9" value={label(f.label, 'en')} disabled={!edit} onChange={(e) => field(f.id, (x) => { x.label.en = e.target.value; })} aria-label="Label (English)" /><div className="text-[11px] text-ink-faint mt-1 num">{f.id} · {f.type}{f.unit ? ` · ${f.unit}` : ''}{codeOf(draft, f.id) ? ` · ${codeOf(draft, f.id).system} ${codeOf(draft, f.id).value}` : ''}</div></div>
              <input className="field h-9" dir="rtl" value={label(f.label, 'ar')} disabled={!edit} onChange={(e) => field(f.id, (x) => { x.label.ar = e.target.value; })} aria-label="Label (Arabic)" />
              <div className="flex items-center gap-1">
                <label className="flex items-center gap-1.5 text-xs text-ink-soft me-2"><input type="checkbox" disabled={!edit || f.type === 'computed'} checked={Boolean(f.required)} onChange={(e) => field(f.id, (x) => { x.required = e.target.checked || undefined; })} />Required</label>
                {edit && <><button className="btn-ghost h-8 w-8 px-0" onClick={() => move(i, -1)} aria-label="Move up">↑</button><button className="btn-ghost h-8 w-8 px-0" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                  {f.id.startsWith('new_') && <button className="btn-ghost h-8 w-8 px-0 hover:text-triage-emergency" onClick={() => upd((d) => { const s = d.sections.find((x) => x.id === sel); s.fields = s.fields.filter((x) => x.id !== f.id); })} aria-label="Delete"><Icon name="close" className="h-4 w-4" /></button>}</>}
              </div>
            </li>
          ))}
          {!sec.fields.length && <li><Empty icon="form" title="No questions in this section" /></li>}
        </ul>
      </section>
      <aside className="space-y-4 self-start">
        <section className="card p-5">
          <div className="flex items-center justify-between"><span className="font-medium">{label(draft.title, 'en')}</span><span className="badge-amber">Draft v{draft.version}</span></div>
          <p className="text-sm text-ink-soft mt-1">Live: v{ped.version}. Existing visits keep the version they were signed with.</p>
          <div className={`mt-4 rounded-lg px-3 py-2 text-sm ${errors.length ? 'bg-tint-emergency text-triage-emergency' : 'bg-tint-routine text-triage-routine'}`}>{errors.length ? `${errors.length} problem${errors.length > 1 ? 's' : ''}: ${errors[0]}` : 'The draft is valid.'}</div>
          <div className="mt-4 grid gap-2">
            <button className="btn-line" onClick={() => setPreview(true)}>Preview form</button>
            <button className="btn-line" onClick={() => setJson(true)}>View JSON</button>
            {edit && <button className="btn-pen" disabled={errors.length > 0 || proposed} onClick={() => { setProposed(true); dispatch({ type: 'proposeTemplate', id: draft.id, version: draft.version }); }}>{proposed ? 'Proposed for approval' : 'Propose for publishing'}</button>}
          </div>
          {proposed && <p className="text-xs text-ink-faint mt-3">A template approver who is not you must publish it.</p>}
          {!edit && <p className="text-xs text-ink-faint mt-3">Your role can view the form. Clinic leads and admins propose changes.</p>}
        </section>
      </aside>
      {preview && <Drawer title={`Preview: ${label(draft.title, 'en')} v${draft.version}`} onClose={() => setPreview(false)} width="max-w-4xl"><VisitForm template={draft} patient={{ allergies: [] }} ctx={{ ageMonths: 14, sex: 'female' }} canSign={false} signLabel="Preview only" onSign={() => {}} /></Drawer>}
      {json && <Drawer title="Template JSON" onClose={() => setJson(false)} width="max-w-3xl"><pre className="text-xs num bg-paper-raised border border-rule rounded-lg p-4 overflow-auto max-h-[75vh]" dir="ltr">{JSON.stringify(draft, null, 1)}</pre></Drawer>}
    </div>
  );
}

function Locations() {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="card">
        <div className="card-head"><h2 className="card-title">Locations</h2></div>
        <table className="tbl"><thead><tr><th>Name</th><th>Tags</th></tr></thead><tbody>{LOCATIONS.map((l) => <tr key={l.id}><td className="font-medium">{l.name}</td><td><div className="flex flex-wrap gap-1">{l.tags.map((t) => <span key={t} className="badge-gray capitalize">{t} location</span>)}</div></td></tr>)}</tbody></table>
      </section>
      <section className="card">
        <div className="card-head"><h2 className="card-title">Wards and beds</h2></div>
        <table className="tbl"><thead><tr><th>Ward</th><th>Beds</th></tr></thead><tbody>{WARDS.map((w) => <tr key={w.id}><td className="font-medium">{w.name}</td><td className="num text-ink-soft">{w.beds.length} · {w.beds.join(', ')}</td></tr>)}</tbody></table>
        <div className="card-head border-t"><h2 className="card-title">Visit types and programmes</h2></div>
        <div className="p-5 flex flex-wrap gap-1.5">{VISIT_TYPES.map((v) => <span key={v.id} className="badge-pen">{v.name}</span>)}{PROGRAMS.map((g) => <span key={g.id} className="badge-gray">{g.name}</span>)}</div>
      </section>
    </div>
  );
}

function Providers({ staff }) {
  return (
    <section className="card">
      <div className="card-head"><h2 className="card-title">Providers and users</h2><span className="text-xs text-ink-faint">Invitations and role changes go through a server function in production.</span></div>
      <table className="tbl"><thead><tr><th>Name</th><th>Roles</th><th className="hidden md:table-cell">Facilities</th></tr></thead>
        <tbody>{staff.map((s) => <tr key={s.uid}><td><span className="flex items-center gap-2.5"><Avatar name={s.name} size={30} /><span className="font-medium">{s.name}</span></span></td><td><div className="flex flex-wrap gap-1">{s.roles.map((r) => <span key={r} className="badge-pen capitalize">{r.replace('_', ' ')}</span>)}</div></td><td className="hidden md:table-cell text-ink-soft">{s.facilities.length ? 'عيادة الأطفال' : 'Aggregates only'}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

function Clinics({ state, dispatch }) {
  const [name, setName] = useState(''); const [type, setType] = useState('physical');
  const [dept, setDept] = useState(''); const [docName, setDocName] = useState(''); const [spec, setSpec] = useState('');
  const clinics = state.clinics || []; const active = clinics.find((c) => c.id === state.activeClinicId) || clinics[0];
  return (
    <div className="space-y-6 max-w-3xl" dir="rtl">
      <section className="card p-5">
        <h2 className="card-title mb-1">عياداتي — واقعية وافتراضية</h2>
        <p className="text-sm text-ink-soft mb-3">كل عيادة بحسابها وتفاصيلها وأقسامها وأطبائها. تُحفظ على الجهاز فوراً وتتزامن مع Firestore عند تسجيل الدخول بحساب العيادة.</p>
        {clinics.length === 0 && <p className="text-sm text-ink-faint mb-3">لا عيادات بعد — أضف أول عيادة.</p>}
        <div className="space-y-2 mb-4">
          {clinics.map((c) => (
            <button key={c.id} onClick={() => dispatch({ type: 'setActiveClinic', id: c.id })} className={`w-full text-start rounded-3xl border p-4 ${active?.id === c.id ? 'border-pen bg-pen-wash' : 'border-rule bg-paper-sheet'}`}>
              <b>{c.type === 'virtual' ? '📹 عيادة افتراضية' : '🏥 عيادة واقعية'} — {c.name}</b>
              <span className="block text-xs text-ink-soft">{(state.departments || []).filter((d) => d.clinicId === c.id).length} قسم · {(state.doctors || []).filter((d) => d.clinicId === c.id).length} طبيب{c.address ? ` · ${c.address}` : ''}{c.hours ? ` · ${c.hours}` : ''}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <input className="field flex-1 min-w-[180px]" placeholder="اسم العيادة" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" className={type === 'physical' ? 'btn-pen' : 'btn-line'} onClick={() => setType('physical')}>🏥 واقعية</button>
          <button type="button" className={type === 'virtual' ? 'btn-pen' : 'btn-line'} onClick={() => setType('virtual')}>📹 افتراضية</button>
          <button className="btn-pen" disabled={!name.trim()} onClick={() => { dispatch({ type: 'addClinic', clinic: { name: name.trim(), type } }); setName(''); }}>＋ إضافة عيادة</button>
        </div>
      </section>
      {active && (
        <section className="card p-5">
          <h2 className="card-title mb-3">أقسام وأطباء: {active.name}</h2>
          <div className="flex flex-wrap gap-2 mb-2">
            {(state.departments || []).filter((d) => d.clinicId === active.id).map((d) => <span key={d.id} className="badge-pen">{d.name}</span>)}
            {(state.doctors || []).filter((d) => d.clinicId === active.id).map((d) => <span key={d.id} className="badge-gray">د. {d.name}{d.specialty ? ` — ${d.specialty}` : ''}</span>)}
          </div>
          <div className="flex flex-wrap gap-2 mb-2">
            <input className="field flex-1 min-w-[160px]" placeholder="اسم القسم (أطفال، باطنية…)" value={dept} onChange={(e) => setDept(e.target.value)} />
            <button className="btn-line" disabled={!dept.trim()} onClick={() => { dispatch({ type: 'addDepartment', department: { clinicId: active.id, name: dept.trim() } }); setDept(''); }}>＋ قسم</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <input className="field flex-1 min-w-[160px]" placeholder="اسم الطبيب" value={docName} onChange={(e) => setDocName(e.target.value)} />
            <input className="field flex-1 min-w-[140px]" placeholder="التخصص" value={spec} onChange={(e) => setSpec(e.target.value)} />
            <button className="btn-line" disabled={!docName.trim()} onClick={() => { dispatch({ type: 'addDoctor', doctor: { clinicId: active.id, name: docName.trim(), specialty: spec.trim() } }); setDocName(''); setSpec(''); }}>＋ طبيب</button>
          </div>
          {active.type === 'virtual' && <p className="text-sm text-ink-soft mt-3">العيادة الافتراضية تعتمد على «تواصل آمن»: فيديو وكتابة وصور بموافقة العيادة.</p>}
        </section>
      )}
    </div>
  );
}

function System({ state, dispatch }) {
  const size = new Blob([JSON.stringify(state)]).size;
  const [fname, setFname] = useState(state.facilityName || '');
  const [fee, setFee] = useState(state.visitFee || 0);
  const { prod, productionMode, setProd } = useStore();
  const rows = [
    ['App version', '0.2.0 (demo)'], ['Database', 'Cloud Firestore, me-central1 (Middle East), offline cache on'], ['Hosting', 'easy-medical-records.web.app'],
    ['Languages', 'English, Arabic (right to left)'], ['Template', `${label(ped.title, 'en')} v${ped.version}`], ['Coding systems', 'ICD-10, LOINC, ATC'],
    ['Demo data in this browser', `${(size / 1024).toFixed(0)} KB · ${state.patients.length} patients · ${state.orders.length} orders · ${state.results.length} results`],
  ];
  return (
    <div className="space-y-6 max-w-3xl">
      <section className="card p-5">
        <h2 className="card-title mb-3">Clinic branding and billing</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Clinic name (shown in the sidebar and on printed papers)"><input className="field" value={fname} onChange={(e) => setFname(e.target.value)} placeholder="عيادة الأطفال" /></Field>
          <Field label="Visit fee (0 = billing off)"><input type="number" min="0" className="field num" value={fee} onChange={(e) => setFee(e.target.value)} /></Field>
        </div>
        <div className="mt-4 flex gap-2">
          <button className="btn-pen" onClick={() => { dispatch({ type: 'setFacilityName', name: fname.trim() }); dispatch({ type: 'setVisitFee', fee }); }}>Save</button>
          <span className="text-sm text-ink-faint self-center">A signed visit raises the fee as a charge; see Reports → Takings for the day’s total and receipts.</span>
        </div>
      </section>
      <section className="card p-5">
        <h2 className="card-title mb-2">Production mode (real data)</h2>
        <p className="text-sm text-ink-soft">Local mode keeps the clinic’s real records on this device only. Production mode signs staff in with Firebase Auth and mirrors the clinic’s data to Firestore, so it is backed up and shared between devices. One-time Firebase setup: Authentication → Email/Password + Anonymous on, Firestore created, firestore.rules deployed. Then create the clinic account from the sign-in screen (عيادة جديدة).</p>
        {productionMode ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="badge-green">Production on</span>
            {prod ? <span className="text-sm">Signed in as {prod.user.name} · {prod.user.roles.join(', ')}</span> : <span className="text-sm text-ink-soft">Not signed in — the sign-in screen shows at startup.</span>}
            {prod && <button className="btn-line btn-sm" onClick={async () => { await prodSignOut(); setProd(null); }}>Sign out</button>}
            <button className="btn-ghost btn-sm" onClick={() => { setProductionMode(false); window.location.reload(); }}>Back to demo mode</button>
          </div>
        ) : (
          <button className="btn-pen mt-3" onClick={() => { setProductionMode(true); window.location.reload(); }}>Turn on production mode</button>
        )}
      </section>
      <section className="card"><table className="tbl"><tbody>{rows.map(([k, v]) => <tr key={k}><td className="text-ink-soft w-1/3">{k}</td><td>{v}</td></tr>)}</tbody></table></section>
    </div>
  );
}
