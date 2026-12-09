import React, { useMemo, useState } from 'react';
import { ageInDays, ageInMonths, lmsAt, valueAtZ, zOf, weightForLengthHeightZ, bmi as bmiOf, muacBand, acuteMalnutrition, zBand } from '../lib/growth.js';

// GrowthChart: the child's measurements on the official WHO 2006 charts.
// Curves are the -3, -2, 0, +2, +3 z lines in the app's triage colours, so
// a child under the orange line reads "priority" here exactly as in triage.

const C = { m3: 'rgb(200 16 46)', m2: 'rgb(204 102 0)', zero: 'rgb(36 122 74)', p2: 'rgb(204 102 0)', p3: 'rgb(200 16 46)', child: 'rgb(52 74 214)' };
const ZS = [-3, -2, 0, 2, 3];
const ZC = { '-3': C.m3, '-2': C.m2, '0': C.zero, '2': C.p2, '3': C.p3 };

const INDICATORS = [
  { id: 'wfa', name: 'Weight for age', unit: 'kg' },
  { id: 'lhfa', name: 'Length / height for age', unit: 'cm' },
  { id: 'wlh', name: 'Weight for length / height', unit: 'kg' },
  { id: 'hcfa', name: 'Head circumference', unit: 'cm' },
  { id: 'bfa', name: 'BMI for age', unit: 'kg/m²' },
];

function pointsFor(ind, patient, vitals) {
  const dob = patient.dob;
  if (ind === 'wfa') return (patient.growth || []).map((g) => ({ x: ageInDays(dob, g.date), y: g.weight, at: g.date }));
  const rows = [...(vitals || [])].sort((a, b) => a.at - b.at);
  if (ind === 'lhfa') return rows.filter((r) => r.height > 0).map((r) => ({ x: ageInDays(dob, r.at), y: r.height, at: r.at }));
  if (ind === 'hcfa') return rows.filter((r) => r.head > 0).map((r) => ({ x: ageInDays(dob, r.at), y: r.head, at: r.at }));
  if (ind === 'wlh') return rows.filter((r) => r.weight > 0 && r.height > 0).map((r) => ({ x: r.height, y: r.weight, at: r.at }));
  if (ind === 'bfa') return rows.filter((r) => r.weight > 0 && r.height > 0).map((r) => ({ x: ageInDays(dob, r.at), y: bmiOf(r.weight, r.height), at: r.at }));
  return [];
}

function zFor(ind, patient, pt) {
  if (ind === 'wfa') return zOf('wfa', pt.y, patient.sex, pt.x);
  if (ind === 'lhfa') return zOf('lhfa', pt.y, patient.sex, pt.x);
  if (ind === 'hcfa') return zOf('hcfa', pt.y, patient.sex, pt.x);
  if (ind === 'bfa') return zOf('bfa', pt.y, patient.sex, pt.x);
  return weightForLengthHeightZ(pt.y, patient.sex, pt.x, ageInMonths(patient.dob, pt.at));
}

function tableFor(ind, patient) {
  if (ind === 'wlh') return ageInMonths(patient.dob) >= 24 ? 'wfh' : 'wfl';
  return ind;
}

export default function GrowthChart({ patient, vitals }) {
  const [ind, setInd] = useState('wfa');
  const pts = useMemo(() => pointsFor(ind, patient, vitals), [ind, patient, vitals]);
  const table = tableFor(ind, patient);
  const isAge = ind !== 'wlh';

  const chart = useMemo(() => {
    if (!pts.length) return null;
    const xs = pts.map((p) => p.x);
    let x0 = Math.min(...xs), x1 = Math.max(...xs);
    const padX = isAge ? 30 : 4;
    x0 = Math.max(isAge ? 0 : table === 'wfh' ? 65 : 45, x0 - padX);
    x1 = Math.min(isAge ? 1856 : table === 'wfh' ? 120 : 110, x1 + padX);
    if (x1 - x0 < (isAge ? 60 : 8)) x1 = x0 + (isAge ? 60 : 8);
    const curves = {};
    for (const z of ZS) {
      const line = [];
      for (let i = 0; i <= 40; i++) {
        const x = x0 + ((x1 - x0) * i) / 40;
        const l = lmsAt(table, patient.sex, x);
        if (l) line.push({ x, y: valueAtZ(z, l) });
      }
      curves[z] = line;
    }
    const ys = [...pts.map((p) => p.y), ...curves[-3].map((p) => p.y), ...curves[3].map((p) => p.y)];
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const padY = (y1 - y0) * 0.08 || 1;
    y0 -= padY; y1 += padY;
    return { x0, x1, y0, y1, curves };
  }, [pts, table, patient.sex, isAge]);

  const latest = pts.at(-1);
  const latestZ = latest ? zFor(ind, patient, latest) : null;
  const band = zBand(latestZ);

  // Faltering: the latest weight-for-age z sits a full band or more below
  // the best earlier reading.
  const falter = useMemo(() => {
    const w = pointsFor('wfa', patient, vitals);
    if (w.length < 2) return null;
    const zs = w.map((p) => zOf('wfa', p.y, patient.sex, p.x)).filter((z) => z != null);
    if (zs.length < 2) return null;
    const drop = Math.max(...zs.slice(0, -1)) - zs.at(-1);
    return drop >= 1 ? drop : null;
  }, [patient, vitals]);

  // Acute malnutrition from the latest paired measurements and MUAC.
  const nutrition = useMemo(() => {
    const rows = [...(vitals || [])].sort((a, b) => a.at - b.at);
    const paired = rows.filter((r) => r.weight > 0 && r.height > 0).at(-1);
    const muacRow = rows.filter((r) => r.muac > 0).at(-1);
    const ageM = ageInMonths(patient.dob);
    const wflz = paired ? weightForLengthHeightZ(paired.weight, patient.sex, paired.height, ageInMonths(patient.dob, paired.at)) : null;
    const muacCm = muacRow ? muacRow.muac / 10 : null; // vitals record MUAC in mm
    return { wflz, muacCm, mb: muacBand(muacCm, ageM), am: acuteMalnutrition({ wflz, muacCm, ageMonths: ageM }) };
  }, [patient, vitals]);

  const W = 720, H = 380, PL = 46, PR = 14, PT = 12, PB = 30;
  const X = (x) => (chart ? PL + ((x - chart.x0) / (chart.x1 - chart.x0)) * (W - PL - PR) : 0);
  const Y = (y) => (chart ? PT + (1 - (y - chart.y0) / (chart.y1 - chart.y0)) * (H - PT - PB) : 0);
  const path = (line) => line.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const ticks = chart ? Array.from({ length: 5 }, (_, i) => chart.x0 + ((chart.x1 - chart.x0) * i) / 4) : [];
  const meta = INDICATORS.find((i) => i.id === ind);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
        {INDICATORS.map((i) => (
          <button key={i.id} onClick={() => setInd(i.id)} className={`rounded-full border px-3 h-8 text-sm ${ind === i.id ? 'bg-pen text-white border-pen' : 'border-rule text-ink-soft hover:border-pen/50'}`}>{i.name}</button>
        ))}
        {latestZ != null && (
          <span className={`ms-auto badge ${band === 'severe' ? 'badge-red' : band === 'moderate' || band === 'high' || band === 'very high' ? 'badge-amber' : 'badge-green'}`}>
            latest z {latestZ > 0 ? '+' : ''}{latestZ.toFixed(1)} · {band}
          </span>
        )}
      </div>

      {nutrition.am && (
        <p role="alert" className={`mx-4 mt-3 text-sm px-3 py-2 rounded-slip ${nutrition.am === 'SAM' ? 'bg-tint-emergency text-triage-emergency' : 'bg-tint-priority text-triage-priority'}`}>
          {nutrition.am === 'SAM' ? 'Severe acute malnutrition' : 'Moderate acute malnutrition'}
          {nutrition.wflz != null && <> · weight-for-length/height z {nutrition.wflz.toFixed(1)}</>}
          {nutrition.muacCm != null && nutrition.mb && <> · MUAC {nutrition.muacCm.toFixed(1)} cm ({nutrition.mb})</>}
          {' '}— assess and manage by the national protocol.
        </p>
      )}
      {falter != null && (
        <p className="mx-4 mt-3 text-sm px-3 py-2 rounded-slip bg-tint-priority text-triage-priority">
          Growth faltering: weight-for-age z has fallen {falter.toFixed(1)} from its best earlier reading. Look for illness, feeding problems and social causes.
        </p>
      )}

      {!chart || pts.length === 0 ? (
        <p className="px-4 py-8 text-sm text-ink-faint">No {meta.name.toLowerCase()} measurements yet. Record vitals to start the line.</p>
      ) : (
        <div className="px-2 pb-2 overflow-x-auto">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px]" role="img" aria-label={`${meta.name} chart, latest z ${latestZ?.toFixed(1)}`}>
            {ticks.map((t, i) => (
              <g key={i}>
                <line x1={X(t)} x2={X(t)} y1={PT} y2={H - PB} stroke="currentColor" strokeOpacity="0.07" />
                <text x={X(t)} y={H - 8} textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.55">{isAge ? `${Math.round(t / 30.4375)} mo` : `${Math.round(t)} cm`}</text>
              </g>
            ))}
            {chart.curves[-2].length > 1 && chart.curves[2].length > 1 && (
              <path d={`${path(chart.curves[2])}L${X(chart.x1)},${Y(chart.curves[-2].at(-1).y)}L${X(chart.x0)},${Y(chart.curves[-2][0].y)}Z`} fill="rgb(36 122 74)" opacity="0.07" />
            )}
            {ZS.map((z) => chart.curves[z].length > 1 && (
              <g key={z}>
                <path d={path(chart.curves[z])} fill="none" stroke={ZC[z]} strokeWidth={z === 0 ? 1.4 : 1.1} strokeDasharray={z === 0 ? '' : '5 4'} opacity="0.85" />
                <text x={W - PR + 2} y={Y(chart.curves[z].at(-1).y) + 3} fontSize="10.5" fill={ZC[z]}>{z > 0 ? `+${z}` : z}</text>
              </g>
            ))}
            {pts.length > 1 && <path d={path(pts)} fill="none" stroke={C.child} strokeWidth="2.2" strokeLinejoin="round" />}
            {pts.map((p, i) => <circle key={i} cx={X(p.x)} cy={Y(p.y)} r={i === pts.length - 1 ? 4 : 2.6} fill={C.child} />)}
            <text x={PL - 8} y={PT + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.55">{meta.unit}</text>
          </svg>
        </div>
      )}
      <p className="px-4 pb-3 text-xs text-ink-faint">WHO Child Growth Standards 2006 (official LMS tables). Shaded band is −2 to +2 z.</p>
    </div>
  );
}
