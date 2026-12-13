import React from 'react';
import { useTranslation } from 'react-i18next';
import { ageInDays, ageInMonths, lmsAt, valueAtZ, weightForAgeZAt, zToPercentile } from '../lib/growth.js';

/**
 * Weight over age, drawn over the -2 to +2 z band of the official WHO 2006
 * chart (blue for boys and pink for girls). The patient header's signature.
 */
export default function GrowthSpark({ patient, width = 220, height = 56, showLabel = true }) {
  const { t } = useTranslation();
  const pts = (patient.growth || []).map((g) => ({ d: ageInDays(patient.dob, g.date), m: ageInMonths(patient.dob, g.date), kg: g.weight, date: g.date })).filter((p) => p.m <= 60);
  if (pts.length < 2) return <span className="text-sm text-ink-faint">Growth line appears after two weights</span>;
  const d0 = Math.max(0, Math.min(...pts.map((p) => p.d)) - 30), d1 = Math.max(...pts.map((p) => p.d)) + 30;
  const ages = Array.from({ length: 13 }, (_, i) => d0 + ((d1 - d0) * i) / 12);
  const band = ages.map((d) => { const l = lmsAt('wfa', patient.sex, d); return l ? { d, lo: valueAtZ(-2, l), hi: valueAtZ(2, l), med: l[1] } : null; }).filter(Boolean);
  const all = [...band.flatMap((b) => [b.lo, b.hi]), ...pts.map((p) => p.kg)];
  const k0 = Math.min(...all) * 0.95, k1 = Math.max(...all) * 1.03;
  const X = (d) => 2 + ((d - d0) / (d1 - d0)) * (width - 4), Y = (kg) => height - 2 - ((kg - k0) / (k1 - k0)) * (height - 4);
  const bandPath = `M${band.map((b) => `${X(b.d)},${Y(b.hi)}`).join('L')}L${[...band].reverse().map((b) => `${X(b.d)},${Y(b.lo)}`).join('L')}Z`;
  const last = pts.at(-1), z = weightForAgeZAt(last.kg, patient.sex, patient.dob, last.date);
  const tone = z == null ? 'text-ink' : z < -3 ? 'text-triage-emergency' : z < -2 ? 'text-triage-priority' : 'text-ink';
  return (
    <div className="flex items-center gap-3">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Weight-for-age, latest z ${z?.toFixed(1)}`}>
        <path d={bandPath} fill={patient.sex === 'female' ? '#F7DDE8' : '#DCEAF7'} />
        <path d={`M${band.map((b) => `${X(b.d)},${Y(b.med)}`).join('L')}`} fill="none" stroke="#18233A" strokeOpacity=".18" strokeDasharray="2 3" />
        <path d={`M${pts.map((p) => `${X(p.d)},${Y(p.kg)}`).join('L')}`} fill="none" stroke="#2B3FB4" strokeWidth="2" strokeLinejoin="round" />
        {pts.map((p, i) => <circle key={i} cx={X(p.d)} cy={Y(p.kg)} r={i === pts.length - 1 ? 3.5 : 2} fill="#2B3FB4" />)}
      </svg>
      {showLabel && z != null && (
        <div className="leading-tight">
          <div dir="ltr" className={`num text-2xl font-light ${tone}`}>{z > 0 ? '+' : ''}{z.toFixed(1)}<span className="text-sm ms-0.5">z</span></div>
          <div className="text-xs text-ink-faint">{t('weightForAge')} · {last.kg} kg · P{zToPercentile(z)}</div>
        </div>
      )}
    </div>
  );
}
