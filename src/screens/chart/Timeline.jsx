import React, { useState } from 'react';
import { Card } from '../../components/ui.jsx';
import { patientTimeline } from '../../lib/timeline.js';

// Longitudinal timeline: the child's whole story in one place,
// filterable by kind.
const KINDS = ['all', 'visit', 'drug', 'lab', 'result', 'note', 'ladder', 'package', 'appointment'];

export default function TimelineTab({ p, state }) {
  const [kind, setKind] = useState('all');
  const events = patientTimeline(state, p.id).filter((e) => kind === 'all' || e.kind === kind);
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
