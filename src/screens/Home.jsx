import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { ageLabel } from '../lib/growth.js';
import { effectiveLevel } from '../lib/triage.js';
import { LOCATIONS, VISIT_TYPES } from '../demo/catalog.js';
import { Avatar, Card, Empty, Icon, LevelTag, PageHead, fmtTime, since } from '../components/ui.jsx';
import { orderLine } from '../lib/orders.js';
import { recallList, whatsappLink } from '../lib/recall.js';
import { smartSearch } from '../lib/smartSearch.js';

function Tile({ to, icon, label, value, hint, tone }) {
  const color = { red: 'text-triage-emergency', amber: 'text-triage-priority' }[tone] || '';
  const body = (
    <div className="card p-4 h-full hover:border-pen/40 hover:shadow-pop transition-shadow">
      <div className="flex items-center justify-between">
        <span className="h-11 w-11 rounded-full bg-pen-wash text-pen grid place-items-center"><Icon name={icon} className="h-[18px] w-[18px]" /></span>
        {to && <Icon name="chevron" className="h-4 w-4 text-ink-faint rtl:rotate-180" />}
      </div>
      <div className={`num mt-3 text-[28px] leading-none font-medium ${color}`}>{value}</div>
      <div className="text-sm mt-1.5">{label}</div>
      {hint && <div className="text-xs text-ink-faint mt-0.5">{hint}</div>}
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}

export default function Home() {
  const { t, i18n } = useTranslation();
  const { state, user } = useStore();
  const [showAllVisits, setShowAllVisits] = useState(false);
  const [query, setQuery] = useState('');
  const hits = smartSearch(state, query);
  const names = can(user, 'patient.readNames');
  const byId = useMemo(() => Object.fromEntries(state.patients.map((p) => [p.id, p])), [state.patients]);
  const active = state.visits.filter((v) => !v.end && byId[v.patientId]).sort((a, b) => b.start - a.start);
  const inClinic = state.tickets.filter((x) => x.step !== 'done');
  const emergencies = inClinic.filter((x) => x.triage && effectiveLevel(x) === 'emergency').length;
  const inpatients = state.admissions.filter((a) => a.status === 'admitted').length;
  const requests = state.admissions.filter((a) => a.status === 'requested').length;
  const labNew = state.orders.filter((o) => o.kind === 'lab' && ['new', 'in_progress'].includes(o.fulfillment));
  const labStat = labNew.filter((o) => o.urgency === 'stat').length;
  const rx = state.orders.filter((o) => o.kind === 'drug' && o.status === 'active' && o.fulfillment === 'new').length;
  const appts = [...state.appointments].sort((a, b) => a.at - b.at);
  const alerts = state.alerts.filter((a) => a.status === 'new');
  const hour = new Date().getHours();
  const hello = t(hour < 12 ? 'goodMorning' : hour < 17 ? 'goodAfternoon' : 'goodEvening');
  const loc = LOCATIONS.find((l) => l.id === state.locationId);
  const ticketOf = (pid) => inClinic.find((x) => x.patientId === pid);
  const recalls = names ? recallList(state) : [];

  return (
    <div className="pb-24">
      <PageHead eyebrow={`${new Date().toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · ${loc?.name}`} title={`${hello}, ${user.name.replace(/^Dr\. /, 'Dr. ').split(' ').slice(0, 2).join(' ')}`}>
        {can(user, 'patient.register') && <Link className="btn-pen" to="/patients?new=1"><Icon name="plus" className="h-4 w-4" />تسجيل مريض</Link>}
        {names && <Link className="btn-line" to="/flow">سير العيادة</Link>}
      </PageHead>


      {state.patients.length === 0 && (
        <div className="px-5 md:px-8 mb-4">
          <div className="rounded-[28px] bg-gradient-to-l from-[#2457F5] to-[#123a9e] p-6 text-white shadow">
            <h2 className="text-xl font-bold">عيادتك جاهزة — من غير أي بيانات تجريبية</h2>
            <p className="text-sm text-blue-100 mt-1">ابدأ بتسجيل أول طفل، وبعدها المواعيد وسير العيادة والتواصل الآمن حيشتغلوا على بيانات حقيقية محفوظة على هذا الجهاز.</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <Link className="rounded-full bg-white text-[#123a9e] font-bold px-5 h-11 grid place-items-center" to="/patients?new=1">تسجيل أول مريض</Link>
              <Link className="rounded-full bg-white/15 text-white font-bold px-5 h-11 grid place-items-center" to="/connect">تواصل آمن</Link>
              <Link className="rounded-full bg-white/15 text-white font-bold px-5 h-11 grid place-items-center" to="/appointments">المواعيد</Link>
            </div>
          </div>
        </div>
      )}

      <div className="px-5 md:px-8 mb-4">
        <input className="input w-full py-3 text-base" value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="بحث فوري: مريض، تشخيص، دواء، ملاحظة…" aria-label="Smart search" />
        {hits.length > 0 && (
          <ul className="mt-2 divide-y divide-rule rounded-[20px] border border-rule bg-paper-sheet overflow-hidden">
            {hits.map((h, i) => (
              <li key={i}>
                <Link to={`/patients/${h.patientId}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-paper-raised">
                  <span className="badge-pen">{h.kind}</span>
                  <span className="font-medium">{h.title}</span>
                  <span className="text-ink-faint">{h.patientName}{h.detail ? ` · ${h.detail}` : ''}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="px-5 md:px-8 grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <Tile to="/flow" icon="flow" label="في العيادة الآن" value={inClinic.length} hint={emergencies ? `${emergencies} طارئ` : 'لا طوارئ'} tone={emergencies ? 'red' : ''} />
        <Tile to="/flow" icon="stethoscope" label="بانتظار الطبيب" value={inClinic.filter((x) => x.step === 'waiting').length} hint={`${inClinic.filter((x) => x.step === 'triage' || x.step === 'checkin').length} قبل الفرز`} />
        <Tile to="/wards" icon="bed" label="داخلي" value={inpatients} hint={requests ? `${requests} بانتظار سرير` : 'لا طلبات إدخال'} tone={requests ? 'amber' : ''} />
        <Tile to="/lab" icon="flask" label="تحاليل مفتوحة" value={labNew.length} hint={labStat ? `${labStat} عاجل` : 'لا عاجل'} tone={labStat ? 'amber' : ''} />
        <Tile to="/pharmacy" icon="pill" label="لصرف الأدوية" value={rx} hint="روشتات موقعة" />
        <Tile to="/appointments" icon="calendar" label="مواعيد اليوم" value={appts.length} hint={`${appts.filter((a) => a.status === 'arrived').length} وصلوا`} />
      </div>


      {(() => {
        const todayAppts = appts.filter((a) => new Date(a.at).toDateString() === new Date().toDateString());
        const online = todayAppts.filter((a) => a.status === 'requested').length;
        return (
          <div className="px-5 md:px-8 mt-4">
            <Card title="حجوزات النهارده · Today's bookings" icon="calendar" pad={false}>
              <div className="grid grid-cols-3 divide-x divide-rule text-center">
                <div className="py-3"><div className="num text-2xl font-medium">{todayAppts.length}</div><div className="text-xs text-ink-faint">حجز النهارده</div></div>
                <div className="py-3"><div className="num text-2xl font-medium text-pen">{online}</div><div className="text-xs text-ink-faint">حجز أونلاين</div></div>
                <div className="py-3"><div className="num text-2xl font-medium">{todayAppts.filter((a) => a.status === 'arrived').length}</div><div className="text-xs text-ink-faint">وصلوا</div></div>
              </div>
              {todayAppts.length > 0 && (
                <ul className="divide-y divide-rule">
                  {todayAppts.slice(0, 6).map((a) => (
                    <li key={a.id} className="px-5 py-2.5 text-sm flex items-center gap-3">
                      <span className="flex-1 min-w-0 truncate">{names && byId[a.patientId] ? byId[a.patientId].name : (a.reason || '—')}</span>
                      <span className="num text-ink-soft">{fmtTime(a.at)}</span>
                      <span className={a.status === 'requested' ? 'badge-amber' : 'badge-pen'}>{a.status === 'requested' ? 'مستني تأكيد' : a.status === 'arrived' ? 'وصل' : 'أكد'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        );
      })()}

      <div className="px-5 md:px-8 mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card title="Active visits" icon="activity" pad={false} action={<span className="flex items-center gap-3"><span className="text-sm text-ink-faint num">{active.length}</span>{active.length > 12 && <button className="text-sm link" onClick={() => setShowAllVisits((s) => !s)}>{showAllVisits ? 'Show less' : 'View all'}</button>}</span>}>
          {!names ? <Empty icon="shield">Your role sees totals only.</Empty> : !active.length ? <Empty icon="activity" title="No open visits">Visits open at check-in or when a clinician starts one.</Empty> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Patient</th><th className="hidden md:table-cell">Visit</th><th className="hidden sm:table-cell">Where</th><th>Started</th><th className="hidden md:table-cell">Status</th></tr></thead>
                <tbody>
                  {active.slice(0, showAllVisits ? undefined : 12).map((v) => {
                    const p = byId[v.patientId], tk = ticketOf(v.patientId);
                    return (
                      <tr key={v.id}>
                        <td><Link to={`/patients/${p.id}`} className="flex items-center gap-3 min-w-0"><Avatar name={p.name} size={32} /><span className="min-w-0"><span className="block font-medium hover:text-pen truncate">{p.name}</span><span className="block text-xs text-ink-faint num">{p.mrn} · {ageLabel(p.dob)}</span></span></Link></td>
                        <td className="hidden md:table-cell"><span className={v.type === 'emergency' ? 'badge-red' : v.type === 'inpatient' ? 'badge-pen' : 'badge-gray'}>{VISIT_TYPES.find((x) => x.id === v.type)?.name}</span></td>
                        <td className="hidden sm:table-cell text-ink-soft">{LOCATIONS.find((l) => l.id === v.locationId)?.name}</td>
                        <td className="num text-ink-soft whitespace-nowrap">{fmtTime(v.start)}<span className="block text-xs text-ink-faint">{since(v.start)} ago</span></td>
                        <td className="hidden md:table-cell">{tk ? <LevelTag ticket={tk} /> : v.type === 'inpatient' ? <span className="text-xs text-ink-soft">Bed {state.admissions.find((a) => a.patientId === p.id && a.status === 'admitted')?.bed || '—'}</span> : null}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          {alerts.length > 0 && (
            <Card title="Needs attention" icon="alert" pad={false}>
              <ul className="divide-y divide-rule">
                {alerts.slice(0, 5).map((a) => (
                  <li key={a.id} className="px-5 py-3 text-sm flex gap-3">
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-triage-emergency shrink-0" />
                    <span className="flex-1"><span className="font-medium">{a.disease}</span>{names && byId[a.patientId] && <> · <Link className="link" to={`/patients/${a.patientId}/results`}>{byId[a.patientId].name}</Link></>}<span className="block text-xs text-ink-faint">{since(a.at)} ago · {a.by}</span></span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {recalls.length > 0 && (
            <Card title="Recall worklist · الاستدعاء" icon="alert" pad={false}>
              <ul className="divide-y divide-rule">
                {recalls.slice(0, 8).map((r) => (
                  <li key={r.id} className="px-5 py-2.5 text-sm flex items-center gap-2">
                    <span className="flex-1 min-w-0">
                      <Link to={`/patients/${r.patient.id}`} className="font-medium hover:text-pen">{r.patient.name}</Link>
                      <span className="block text-xs text-ink-faint truncate">{r.title}</span>
                    </span>
                    <a className="btn-line shrink-0" href={whatsappLink(r.patient, r.message)} target="_blank" rel="noreferrer">WhatsApp</a>
                  </li>
                ))}
              </ul>
              {recalls.length > 8 && <p className="px-5 py-2 text-xs text-ink-faint">+{recalls.length - 8} more</p>}
            </Card>
          )}
          <Card title="Today’s appointments" icon="calendar" pad={false} action={<Link to="/appointments" className="text-sm link">All</Link>}>
            <ul className="divide-y divide-rule">
              {appts.slice(0, 6).map((a) => (
                <li key={a.id} className="px-5 py-2.5 flex items-center gap-3 text-sm">
                  <span className="num w-12 text-ink-soft">{fmtTime(a.at)}</span>
                  <span className="flex-1 min-w-0">{names ? <Link to={`/patients/${a.patientId}`} className="font-medium hover:text-pen truncate block">{byId[a.patientId]?.name}</Link> : 'Patient'}<span className="block text-xs text-ink-faint truncate">{a.reason} · {a.clinician}</span></span>
                  <span className={a.status === 'arrived' ? 'badge-green' : 'badge-gray'}>{a.status === 'arrived' ? 'Arrived' : 'Booked'}</span>
                </li>
              ))}
            </ul>
          </Card>
          {names && labNew.length > 0 && (
            <Card title="Lab queue" icon="flask" pad={false} action={<Link to="/lab" className="text-sm link">Open lab</Link>}>
              <ul className="divide-y divide-rule">
                {labNew.slice(0, 4).map((o) => <li key={o.id} className="px-5 py-2.5 text-sm flex items-center gap-2"><span className="flex-1 truncate">{orderLine(o)} <span className="text-ink-faint">· {byId[o.patientId]?.name}</span></span>{o.urgency === 'stat' && <span className="badge-amber">Urgent</span>}</li>)}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
