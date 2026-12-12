import React, { useState } from 'react';
import { allFields, normalRange, rangeStatus } from '../../lib/templateEngine.js';
import { weightForAgeZ, wfaBand, ageInMonths } from '../../lib/growth.js';
import { can } from '../../lib/access.js';
import { Card, Drawer, Empty, Icon, fmtDateTime } from '../../components/ui.jsx';
import GrowthSpark from '../../components/GrowthSpark.jsx';
import GrowthChart from '../../components/GrowthChart.jsx';
import GrowthBody from '../../components/GrowthBody.jsx';
import { vitalScore, SCORE_TEXT } from '../../lib/pews.js';
import ped from '../../templates/pediatrics.v1.json';
import { SectionHead } from './common.jsx';

// Vital signs and biometrics. Ranges come from the specialty template, so a
// change of age band there changes the colouring here.
export const VITALS = [
  { id: 'temp', field: 'temp', label: 'Temperature', unit: '°C', step: 0.1 },
  { id: 'hr', field: 'heart_rate', label: 'Heart rate', unit: '/min' },
  { id: 'rr', field: 'resp_rate', label: 'Breathing rate', unit: '/min' },
  { id: 'spo2', field: 'spo2', label: 'SpO₂', unit: '%' },
  { id: 'weight', field: 'weight', label: 'Weight', unit: 'kg', step: 0.1, bio: true },
  { id: 'height', field: 'length', label: 'Length / height', unit: 'cm', step: 0.1, bio: true },
  { id: 'muac', field: 'muac', label: 'MUAC', unit: 'mm', bio: true },
  { id: 'head', field: 'head_circ', label: 'Head circumference', unit: 'cm', step: 0.1, bio: true },
];
const FIELDS = Object.fromEntries(allFields(ped).map((f) => [f.id, f]));

export const vitalStatus = (v, value, ctx) => (FIELDS[v.field] ? rangeStatus(FIELDS[v.field], value, ctx) : null);

export function latestVitals(list) {
  const out = {};
  for (const r of [...list].sort((a, b) => a.at - b.at)) for (const v of VITALS) if (r[v.id] != null && r[v.id] !== '') out[v.id] = { value: r[v.id], at: r.at };
  return out;
}

export function VitalTiles({ p, list, compact }) {
  const ctx = { ageMonths: ageInMonths(p.dob), sex: p.sex };
  const last = latestVitals(list);
  const shown = compact ? VITALS.filter((v) => ['temp', 'hr', 'rr', 'spo2', 'weight', 'muac'].includes(v.id)) : VITALS;
  return (
    <div className={`grid gap-3 ${compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
      {shown.map((v) => {
        const x = last[v.id];
        const st = x ? vitalStatus(v, x.value, ctx) : null;
        const range = FIELDS[v.field] ? normalRange(FIELDS[v.field], ctx) : null;
        return (
          <div key={v.id} className={`rounded-lg border px-3 py-2.5 ${st ? 'border-triage-priority/40 bg-tint-priority' : 'border-rule bg-paper-raised'}`}>
            <div className="text-[12px] text-ink-soft truncate">{v.label}</div>
            <div className="num text-[20px] font-medium leading-tight mt-0.5" dir="ltr" style={{ textAlign: 'start' }}>{x ? x.value : '—'}<span className="text-xs font-normal text-ink-faint ms-1">{v.unit}</span></div>
            <div dir="ltr" style={{ textAlign: 'start' }} className={`text-[11px] num ${st ? 'text-triage-priority font-medium' : 'text-ink-faint'}`}>{st ? (st === 'low' ? 'Below range' : 'Above range') : range ? `${range[0]}–${range[1]}` : x ? 'Recorded' : 'Not taken'}</div>
          </div>
        );
      })}
    </div>
  );
}

function RecordVitals({ p, onClose, onSave }) {
  const [v, setV] = useState({});
  const ctx = { ageMonths: ageInMonths(p.dob), sex: p.sex };
  const z = v.weight ? weightForAgeZ(Number(v.weight), p.sex, ctx.ageMonths) : null;
  const any = Object.values(v).some((x) => x !== '' && x != null);
  return (
    <Drawer title="Record vitals and biometrics" sub={p.name} onClose={onClose}
      footer={<><button className="btn-pen" disabled={!any} onClick={() => onSave(Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '').map(([k, x]) => [k, Number(x)])))}>Save</button><button className="btn-line" onClick={onClose}>Cancel</button></>}>
      <div className="grid grid-cols-2 gap-4">
        {VITALS.map((d) => {
          const st = v[d.id] ? vitalStatus(d, v[d.id], ctx) : null;
          return (
            <label key={d.id} className="block text-sm"><span className="text-ink-soft">{d.label}</span>
              <span className="relative block mt-1">
                <input type="number" inputMode="decimal" step={d.step || 1} className={`field num text-lg pe-14 ${st ? 'border-triage-priority' : ''}`} value={v[d.id] ?? ''} onChange={(e) => setV({ ...v, [d.id]: e.target.value })} />
                <span className="absolute end-3 top-1/2 -translate-y-1/2 text-ink-faint text-sm">{d.unit}</span>
              </span>
              {st && <span className="text-xs text-triage-priority">{st === 'low' ? 'Below' : 'Above'} the usual range for this age</span>}
            </label>
          );
        })}
      </div>
      {z != null && <p className="mt-5 text-sm rounded-lg bg-paper-raised border border-rule px-3 py-2">Weight for age z-score <b className="num">{z > 0 ? '+' : ''}{z.toFixed(1)}</b> · {wfaBand(z)}</p>}
    </Drawer>
  );
}

export default function VitalsTab({ p, state, user, dispatch }) {
  const [open, setOpen] = useState(false);
  const list = state.vitals.filter((x) => x.patientId === p.id).sort((a, b) => b.at - a.at);
  const ctx = { ageMonths: ageInMonths(p.dob), sex: p.sex };
  return (
    <div>
      <SectionHead title="Vitals and biometrics" sub="Latest reading of each, coloured against the usual range for this age.">
        {can(user, 'vitals.write') && <button className="btn-pen" onClick={() => setOpen(true)}><Icon name="plus" className="h-4 w-4" />Record vitals</button>}
      </SectionHead>
      <VitalTiles p={p} list={list} />
      {(() => {
        const last = latestVitals(list);
        const flat = Object.fromEntries(Object.entries(last).map(([k, x]) => [k, x.value]));
        const s = vitalScore(flat, ctx.ageMonths);
        if (!s) return null;
        const tone = s.level === 'urgent' ? 'bg-tint-emergency text-triage-emergency' : s.level === 'watch' ? 'bg-tint-priority text-triage-priority' : 'bg-tint-routine text-triage-routine';
        return <p className={`mt-4 text-sm px-3 py-2 rounded-slip ${tone}`}>Early warning score <b className="num">{s.score}</b> from the latest vitals — {SCORE_TEXT[s.level]}</p>;
      })()}
      <div className="grid gap-6 mt-6 xl:grid-cols-[1fr_300px]">
        <Card title="History" pad={false}>
          {!list.length ? <Empty icon="activity" title="No vitals yet" /> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Taken</th>{VITALS.map((v) => <th key={v.id} className="whitespace-nowrap">{v.label.split(' ')[0]} <span className="normal-case font-normal">{v.unit}</span></th>)}</tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap text-ink-soft num">{fmtDateTime(r.at)}<span className="block text-xs text-ink-faint">{r.by}</span></td>
                      {VITALS.map((v) => { const st = r[v.id] != null ? vitalStatus(v, r[v.id], ctx) : null; return <td key={v.id} className={`num ${st ? 'text-triage-priority font-medium' : ''}`}>{r[v.id] ?? <span className="text-ink-faint">–</span>}</td>; })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Weight for age"><GrowthSpark patient={p} width={260} height={120} /><p className="text-xs text-ink-faint mt-3">Shaded band is −2 to +2 z on the official WHO 2006 chart.</p></Card>
      </div>
      <Card title="Growth body model" className="mt-6"><GrowthBody patient={p} vitals={list} /></Card>
      <Card title="Growth charts" pad={false} className="mt-6"><GrowthChart patient={p} vitals={list} /></Card>
      {open && <RecordVitals p={p} onClose={() => setOpen(false)} onSave={(vitals) => { dispatch({ type: 'recordVitals', patientId: p.id, vitals }); setOpen(false); }} />}
    </div>
  );
}
