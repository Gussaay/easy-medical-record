import React from 'react';
import { useTranslation } from 'react-i18next';
import { ageInMonths, lmsAt, valueAtZ, DEMO_WFA, weightForAgeZ } from '../lib/growth.js';

/**
 * Weight over age, drawn over the -2 to +2 z band (the WHO chart's normal
 * band, blue for boys and pink for girls). The patient header's signature.
 */
export default function GrowthSpark({ patient, width = 220, height = 56, showLabel = true }) {
  const { t } = useTranslation();
  const pts = (patient.growth || []).map((g) => ({ m: ageInMonths(patient.dob, g.date), kg: g.weight })).filter((p) => p.m <= 60);
  if (pts.length < 2) return <span className="text-sm text-ink-faint">Growth line appears after two weights</span>;
  const m0 = Math.max(0, Math.min(...pts.map((p) => p.m)) - 1), m1 = Math.max(...pts.map((p) => p.m)) + 1;
  const ages = Array.from({ length: 13 }, (_, i) => m0 + ((m1 - m0) * i) / 12);
  const band = ages.map((m) => { const l = lmsAt(DEMO_WFA, patient.sex, m); return l ? { m, lo: valueAtZ(-2, l), hi: valueAtZ(2, l), med: l[1] } : null; }).filter(Boolean);
  const all = [...band.flatMap((b) => [b.lo, b.hi]), ...pts.map((p) => p.kg)];
  const k0 = Math.min(...all) * 0.95, k1 = Math.max(...all) * 1.03;
  const X = (m) => 2 + ((m - m0) / (m1 - m0)) * (width - 4), Y = (kg) => height - 2 - ((kg - k0) / (k1 - k0)) * (height - 4);
  const bandPath = `M${band.map((b) => `${X(b.m)},${Y(b.hi)}`).join('L')}L${[...band].reverse().map((b) => `${X(b.m)},${Y(b.lo)}`).join('L')}Z`;
  const last = pts.at(-1), z = weightForAgeZ(last.kg, patient.sex, last.m);
  const tone = z == null ? 'text-ink' : z < -3 ? 'text-triage-emergency' : z < -2 ? 'text-triage-priority' : 'text-ink';
  return (
    <div className="flex items-center gap-3">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Weight-for-age, latest z ${z?.toFixed(1)}`}>
        <path d={bandPath} fill={patient.sex === 'female' ? '#F7DDE8' : '#DCEAF7'} />
        <path d={`M${band.map((b) => `${X(b.m)},${Y(b.med)}`).join('L')}`} fill="none" stroke="#18233A" strokeOpacity=".18" strokeDasharray="2 3" />
        <path d={`M${pts.map((p) => `${X(p.m)},${Y(p.kg)}`).join('L')}`} fill="none" stroke="#2B3FB4" strokeWidth="2" strokeLinejoin="round" />
        {pts.map((p, i) => <circle key={i} cx={X(p.m)} cy={Y(p.kg)} r={i === pts.length - 1 ? 3.5 : 2} fill="#2B3FB4" />)}
      </svg>
      {showLabel && z != null && (
        <div className="leading-tight">
          <div dir="ltr" className={`num text-2xl font-light ${tone}`}>{z > 0 ? '+' : ''}{z.toFixed(1)}<span className="text-sm ms-0.5">z</span></div>
          <div className="text-xs text-ink-faint">{t('weightForAge')}</div>
        </div>
      )}
    </div>
  );
}
