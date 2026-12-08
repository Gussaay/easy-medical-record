import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../data/store.jsx';
import { can } from '../lib/access.js';
import { PageHead, NoAccess } from '../components/ui.jsx';

// In production these numbers come from daily aggregates written by a Cloud
// Function (no names, no raw records). The demo makes a steady two weeks of
// history from a fixed seed so the charts have something to show.
function history() {
  let s = 7;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 864e5);
    const weekend = d.getDay() === 5; // Friday clinic closed
    const visits = weekend ? 0 : Math.round(28 + rnd() * 18);
    return { date: d, visits, emergency: weekend ? 0 : Math.round(visits * (0.05 + rnd() * 0.06)), waitMin: weekend ? null : Math.round(24 + rnd() * 26) };
  });
}

const PEN = '#2B3FB4';

function Bars({ data }) {
  const W = 640, H = 200, max = Math.max(...data.map((d) => d.visits)) * 1.1, bw = (W - 40) / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 28}`} className="w-full" role="img" aria-label="Visits per day over two weeks">
      {[0, 20, 40].map((v) => <g key={v}><line x1="32" x2={W} y1={H - (v / max) * H} y2={H - (v / max) * H} stroke="#E6ECF1" /><text x="26" y={H - (v / max) * H + 4} textAnchor="end" fontSize="11" fill="#7B8798" className="num">{v}</text></g>)}
      {data.map((d, i) => {
        const x = 36 + i * bw, h = (d.visits / max) * H, he = (d.emergency / max) * H;
        return <g key={i}>
          <rect x={x} y={H - h} width={bw - 6} height={h} fill={PEN} fillOpacity={i === data.length - 1 ? 1 : 0.55}><title>{`${d.date.toDateString()}: ${d.visits} visits, ${d.emergency} emergency`}</title></rect>
          <rect x={x} y={H - he} width={bw - 6} height={he} fill="#C8102E" />
          <text x={x + (bw - 6) / 2} y={H + 16} textAnchor="middle" fontSize="11" fill="#7B8798" className="num">{d.date.getDate()}</text>
        </g>;
      })}
    </svg>
  );
}

export default function Dashboards() {
  const { t } = useTranslation();
  const { state, user } = useStore();
  const h = useMemo(history, []);
  if (!can(user, 'dashboard.operations') && !can(user, 'dashboard.clinical') && !can(user, 'dashboard.aggregates')) return <NoAccess />;
  const open = h.filter((d) => d.visits);
  const total = open.reduce((a, d) => a + d.visits, 0);
  const waits = open.map((d) => d.waitMin).sort((a, b) => a - b);
  const median = waits[Math.floor(waits.length / 2)];
  const today = state.tickets;
  const stepWait = [['Check-in to triage', 7], ['Triage to clinician', median], ['With clinician', 12]];
  const ind = [
    ['Visits under 5 years', Math.round(total * 0.82), 'All pediatric visits for children 0 to 59 months'],
    ['Danger-sign cases', open.reduce((a, d) => a + d.emergency, 0), 'Seen by a clinician in a median of 4 min'],
    ['Pneumonia', Math.round(total * 0.11), 'Classified at the visit'],
    ['Severe acute malnutrition', Math.round(total * 0.03), 'MUAC below 115 mm or classified SAM'],
    ['Overdue immunizations found', Math.round(total * 0.07), 'Doses given the same day: 71%'],
  ];
  return (
    <div className="pb-24">
      <PageHead title={t('dashboards')} sub="Pediatrics OPD · last 14 days · counts only, no names" />
      <div className="px-5 md:px-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="bg-paper-sheet border border-rule p-5">
          <div className="flex flex-wrap items-baseline gap-x-10 gap-y-2">
            <h2 className="font-medium w-full">Visits per day</h2>
            <p><span className="num text-vital">{total}</span> <span className="text-ink-soft">visits</span></p>
            <p><span className="num text-vital">{median}</span> <span className="text-ink-soft">min median wait</span></p>
            <p><span className="num text-vital">{today.filter((x) => x.step !== 'done').length}</span> <span className="text-ink-soft">in clinic now</span></p>
          </div>
          <div className="mt-4"><Bars data={h} /></div>
          <p className="text-xs text-ink-faint mt-1"><span className="inline-block h-2 w-2 me-1" style={{ background: '#C8102E' }} />Emergency share of each day. The clinic is closed on Fridays.</p>
        </section>
        <section className="bg-paper-sheet border border-rule p-5">
          <h2 className="font-medium">Where the wait is</h2>
          <ul className="mt-4 space-y-4">
            {stepWait.map(([l, m]) => (
              <li key={l}>
                <div className="flex justify-between text-sm"><span>{l}</span><span className="num">{m} min</span></div>
                <div className="mt-1 h-2 bg-paper-grid"><div className="h-2" style={{ width: `${(m / 60) * 100}%`, background: m > 30 ? '#D97000' : PEN }} /></div>
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-soft mt-4">Most of the wait is between triage and the clinician. A second clinician from 9 to 11 would cut it most.</p>
        </section>
        <section className="bg-paper-sheet border border-rule lg:col-span-2">
          <h2 className="font-medium px-5 pt-5">Pediatric indicators</h2>
          <p className="text-sm text-ink-soft px-5">Each row comes from an indicator in the pediatric template, so a new specialty brings its own rows.</p>
          <table className="w-full text-sm mt-3">
            <tbody>
              {ind.map(([l, n, note]) => (
                <tr key={l} className="border-t border-rule">
                  <td className="px-5 py-3">{l}</td>
                  <td className="px-5 py-3 num text-xl font-light text-end w-24">{n}</td>
                  <td className="px-5 py-3 text-ink-soft hidden md:table-cell">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
