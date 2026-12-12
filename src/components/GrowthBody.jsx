// GrowthBody: child silhouette coloured by WHO z-score status
// (ClinicoQ-inspired 3D growth model, original SVG). Head = head
// circumference, torso = weight-for-age, legs = height-for-age.
// Green within ±2z, amber ±2–3z, red beyond. For explaining growth
// to parents at a glance; numbers stay on the charts.
import { zOf, ageInDays } from '../lib/growth.js';

const colour = (z) => (z == null ? '#cbd5e1' : Math.abs(z) <= 2 ? '#22c55e' : Math.abs(z) <= 3 ? '#f59e0b' : '#ef4444');
const label = (z) => (z == null ? 'no data' : `z ${z >= 0 ? '+' : ''}${z.toFixed(1)}`);

export default function GrowthBody({ patient, vitals = [] }) {
  const latest = [...vitals].sort((a, b) => new Date(b.at) - new Date(a.at))[0] || {};
  const sex = patient.sex === 'female' ? 'female' : 'male';
  const days = patient.dob ? ageInDays(patient.dob, latest.at ? new Date(latest.at) : new Date()) : null;
  const zW = days != null && latest.weight ? zOf('wfa', latest.weight, sex, days) : null;
  const zH = days != null && latest.height ? zOf('lhfa', latest.height, sex, days) : null;
  const zHC = days != null && latest.head ? zOf('hcfa', latest.head, sex, days) : null;
  const rows = [
    ['Head circumference', zHC], ['Weight for age', zW], ['Height for age', zH],
  ];
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 120 240" className="h-44 shrink-0" role="img" aria-label="Growth body model">
        <circle cx="60" cy="34" r="28" fill={colour(zHC)} opacity="0.9" />
        <rect x="34" y="66" width="52" height="78" rx="22" fill={colour(zW)} opacity="0.9" />
        <rect x="14" y="72" width="16" height="66" rx="8" fill={colour(zW)} opacity="0.65" />
        <rect x="90" y="72" width="16" height="66" rx="8" fill={colour(zW)} opacity="0.65" />
        <rect x="38" y="148" width="18" height="82" rx="9" fill={colour(zH)} opacity="0.9" />
        <rect x="64" y="148" width="18" height="82" rx="9" fill={colour(zH)} opacity="0.9" />
      </svg>
      <div className="space-y-2 text-sm">
        {rows.map(([name, z]) => (
          <p key={name} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ background: colour(z) }} />
            <span className="font-medium">{name}</span>
            <span className="text-ink-faint">{label(z)}</span>
          </p>
        ))}
        <p className="text-xs text-ink-faint">Green within ±2z of WHO median. Show parents where their child stands.</p>
      </div>
    </div>
  );
}
