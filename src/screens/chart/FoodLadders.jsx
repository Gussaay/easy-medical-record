import React, { useState } from 'react';
import { Card, Empty } from '../../components/ui.jsx';
import { LADDER_PROTOCOLS, READINESS, parentInstructions } from '../../lib/foodLadders.js';

// Food ladders tab: stepwise milk/egg reintroduction with a readiness
// checklist, per-step outcome logging, automatic step-back on a
// reaction, and one-tap WhatsApp instructions for parents.
export default function FoodLaddersTab({ p, state, dispatch }) {
  const ladders = (state.foodLadders || []).filter((l) => l.patientId === p.id);
  const [protocolId, setProtocolId] = useState('milk');
  const [note, setNote] = useState('');

  const share = (ladder) => {
    const text = encodeURIComponent(parentInstructions(ladder, p.name));
    const phone = String(p.phone || '').replace(/[^\d]/g, '');
    window.open(phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`, '_blank');
  };

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="font-medium">Start a food ladder · بدء سلم طعام</h3>
        <p className="text-sm text-ink-soft mt-1">
          Stepwise reintroduction templates for milk/egg allergy. Confirm suitability, amounts and pace for this child before starting.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {LADDER_PROTOCOLS.map((pr) => (
            <button key={pr.id} onClick={() => setProtocolId(pr.id)}
              className={protocolId === pr.id ? 'btn-pen' : 'btn-line'}>
              {pr.name} · {pr.nameAr}
            </button>
          ))}
          <button className="btn-pen" onClick={() => dispatch({ type: 'startLadder', patientId: p.id, protocolId })}>
            Start ladder
          </button>
        </div>
      </Card>

      {!ladders.length && <Empty>No food ladder yet for this child.</Empty>}

      {ladders.map((ladder) => {
        const protocol = LADDER_PROTOCOLS.find((x) => x.id === ladder.protocolId);
        const ready = ladder.readiness.every(Boolean);
        return (
          <Card key={ladder.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-medium">{protocol.name} · {protocol.nameAr}</h3>
              <span className="text-sm text-ink-soft">
                {ladder.status} · step {ladder.currentStep + 1}/{protocol.steps.length} · since {ladder.startedAt}
              </span>
            </div>

            <div className="mt-3 space-y-1.5">
              {READINESS.map((item, i) => (
                <label key={item} className="flex gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={!!ladder.readiness[i]}
                    onChange={() => dispatch({ type: 'ladderReadiness', id: ladder.id, index: i })} />
                  {item}
                </label>
              ))}
            </div>

            <ol className="mt-4 space-y-1.5">
              {protocol.steps.map((step, i) => (
                <li key={step} className={`rounded-lg px-3 py-2 text-sm ${i === ladder.currentStep && ladder.status !== 'completed' ? 'bg-pen-wash font-medium' : i < ladder.currentStep || ladder.status === 'completed' ? 'text-ink-faint line-through' : ''}`}>
                  {i + 1}. {step}
                </li>
              ))}
            </ol>

            {ladder.status === 'paused' && (
              <p role="alert" className="mt-3 rounded-lg bg-amber-50 text-amber-900 text-sm px-3 py-2">
                Paused after a reaction — stepped back one rung. Review before resuming; treat any new reaction per the allergy plan.
              </p>
            )}
            {ladder.status === 'completed' && (
              <p className="mt-3 rounded-lg bg-emerald-50 text-emerald-900 text-sm px-3 py-2">Ladder completed — food tolerated in normal meals. Keep the allergy record updated.</p>
            )}

            {ladder.status !== 'completed' && (
              <div className="mt-4 flex flex-wrap gap-2">
                <input className="input flex-1 min-w-[180px]" value={note} onChange={(e) => setNote(e.target.value)}
                  placeholder="Amount / symptoms note" aria-label="Outcome note" />
                <button className="btn-pen" disabled={!ready}
                  onClick={() => { dispatch({ type: 'ladderOutcome', id: ladder.id, outcome: 'tolerated', note }); setNote(''); }}>
                  Tolerated → next step
                </button>
                <button className="btn-line" disabled={!ready}
                  onClick={() => { dispatch({ type: 'ladderOutcome', id: ladder.id, outcome: 'reaction', note }); setNote(''); }}>
                  Reaction → step back
                </button>
                {ladder.status === 'paused' && (
                  <button className="btn-line" onClick={() => dispatch({ type: 'ladderResume', id: ladder.id })}>Resume</button>
                )}
              </div>
            )}
            {!ready && ladder.status !== 'completed' && (
              <p className="text-xs text-ink-faint mt-2">Complete the readiness checklist to record outcomes.</p>
            )}

            <button className="btn-line mt-3" onClick={() => share(ladder)}>
              Send parent instructions on WhatsApp
            </button>

            {!!ladder.log?.length && (
              <ul className="mt-4 ruled border-t border-rule text-sm">
                {[...ladder.log].reverse().map((entry, i) => (
                  <li key={i} className="py-2 flex gap-3">
                    <span className="num text-ink-faint">{entry.at}</span>
                    <span>Step {entry.step + 1} — {entry.outcome}{entry.note ? `: ${entry.note}` : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </div>
  );
}
