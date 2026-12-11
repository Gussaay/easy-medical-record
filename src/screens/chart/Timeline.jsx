import React, { useState } from 'react';
import { Card } from '../../components/ui.jsx';
import { patientTimeline } from '../../lib/timeline.js';
import { resultSeries, growthSeries, chartPoints } from '../../lib/trends.js';

// Longitudinal timeline: the child's whole story in one place,
// filterable by kind.
const KINDS = ['all', 'visit', 'drug', 'lab', 'result', 'note', 'ladder', 'package', 'appointment'];


function TrendChart({ series }) {
  const pts = chartPoints(series.points);
  const line = pts.map((pt) => `${pt.x},${pt.y}`).join(' ');
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <p className="text-sm font-medium">{series.name}
        <span className="ms-2 text-xs text-slate-400">
          {series.points[0].value} → {series.points[series.points.length - 1].value}
        </span>
      </p>
      <svg viewBox="0 0 320 110" className="mt-1 w-full" role="img" aria-label={`${series.name} trend`}>
        <polyline points={line} fill="none" stroke="#0f766e" strokeWidth="2.5" strokeLinejoin="round" />
        {pts.map((pt, i) => (
          <g key={i}>
            <circle cx={pt.x} cy={pt.y} r="3.5" fill="#0f766e" />
            <text x={pt.x} y={pt.y - 8} textAnchor="middle" fontSize="10" fill="#475569">{pt.value}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function TimelineTab({ p, state }) {
  const [kind, setKind] = useState('all');
  const events = patientTimeline(state, p.id).filter((e) => kind === 'all' || e.kind === kind);
  const series = [...growthSeries(p), ...resultSeries(state, p.id)];
  return (
    <Card>
      <h3 className="font-medium">Timeline · الخط الزمني للطفل</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button key={k} onClick={() => setKind(k)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${kind === k ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
            {k}
          </button>
        ))}
      </div>
      {series.length > 0 && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {series.map((s) => <TrendChart key={s.name} series={s} />)}
        </div>
      )}
      {events.length === 0 && <p className="mt-3 text-sm text-slate-500">No events yet.</p>}
      <ol className="mt-3 space-y-0 border-s-2 border-teal-100 ps-4">
        {events.slice(0, 100).map((e, i) => (
          <li key={i} className="relative py-2">
            <span className="absolute -start-[21px] top-3.5 h-2.5 w-2.5 rounded-full bg-teal-600" />
            <p className="text-sm font-medium">{e.title}
              <span className="ms-2 text-xs font-normal text-slate-400">
                {new Date(e.at).toLocaleDateString()} · {e.kind}
              </span>
            </p>
            {e.detail && <p className="text-sm text-slate-500">{e.detail}</p>}
          </li>
        ))}
      </ol>
    </Card>
  );
}
