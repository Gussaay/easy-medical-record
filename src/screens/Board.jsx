import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { orderQueue, minutesWaiting } from '../lib/triage.js';

// The waiting-room board: a full-screen display for the wall or a tablet at
// the door. Ticket numbers big, first names only, who is with the clinician
// now and who is waiting — it refreshes itself from the same state the
// front desk works in.

const STEP_LABEL = { checkin: 'Checking in', triage: 'Triage', waiting: 'Waiting', consult: 'With the clinician' };

export default function Board() {
  const { state, facility } = useStore();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const ordered = orderQueue(state.tickets.filter((t) => t.step !== 'done'));
  const inConsult = ordered.filter((t) => t.step === 'consult');
  const waiting = ordered.filter((t) => t.step !== 'consult');
  const firstName = (id) => (byId[id]?.name || '').split(' ')[0];
  const clock = new Date(now).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="fixed inset-0 z-50 overflow-auto" style={{ background: '#101736', color: '#fff' }}>
      <header className="flex items-center gap-4 px-6 md:px-10 py-5" style={{ borderBottom: '1px solid #2A3560' }}>
        <div className="flex-1">
          <div className="text-xl md:text-2xl font-medium">{facility.name}</div>
          <div style={{ color: '#9FB0FF' }}>Please wait for your number to be called</div>
        </div>
        <div className="num text-3xl md:text-4xl font-medium">{clock}</div>
        <Link to="/flow" className="text-sm underline" style={{ color: '#9FB0FF' }}>Close</Link>
      </header>

      <section className="px-6 md:px-10 py-6">
        <h2 className="text-sm uppercase tracking-widest" style={{ color: '#9FB0FF' }}>Now seeing</h2>
        {inConsult.length === 0 ? <p className="mt-3 text-lg" style={{ color: '#C6CFF5' }}>—</p> : (
          <div className="mt-3 flex flex-wrap gap-4">
            {inConsult.map((t) => (
              <div key={t.id} className="rounded-2xl px-6 py-4" style={{ background: '#1D2A5E' }}>
                <div className="num text-5xl font-semibold">{t.no}</div>
                <div className="mt-1 text-lg">{firstName(t.patientId)}{t.clinician ? ` · ${t.clinician}` : ''}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="px-6 md:px-10 pb-10">
        <h2 className="text-sm uppercase tracking-widest" style={{ color: '#9FB0FF' }}>Waiting ({waiting.length})</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {waiting.map((t) => {
            const wait = minutesWaiting(t, now);
            return (
              <div key={t.id} className="rounded-2xl px-5 py-4 flex items-baseline gap-4" style={{ background: '#18224A' }}>
                <span className="num text-4xl font-semibold">{t.no}</span>
                <span className="flex-1">
                  <span className="block text-lg leading-tight">{firstName(t.patientId)}</span>
                  <span className="block text-sm" style={{ color: '#9FB0FF' }}>{STEP_LABEL[t.step] || t.step}</span>
                </span>
                <span className="num text-sm" style={{ color: wait >= 60 ? '#FF7A90' : wait >= 30 ? '#FFB35C' : '#9FB0FF' }}>{wait} min</span>
              </div>
            );
          })}
          {!waiting.length && <p style={{ color: '#C6CFF5' }}>No one is waiting.</p>}
        </div>
      </section>
    </div>
  );
}
