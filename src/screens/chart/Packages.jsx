import React, { useState } from 'react';
import { Card } from '../../components/ui.jsx';
import { packageBalanceText } from '../../lib/packages.js';
import { whatsappLink } from '../../lib/recall.js';

// Session packages tab: bundles of visits/sessions with balance
// tracking and a WhatsApp balance message for parents.
export default function PackagesTab({ p, state, dispatch }) {
  const [form, setForm] = useState({ name: 'متابعة تغذية', sessions: 4, price: '' });
  const mine = (state.packages || []).filter((x) => x.patientId === p.id);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="font-medium">Session packages · باقات الجلسات</h3>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-sm">Package
            <input className="input mt-1" value={form.name} onChange={set('name')} /></label>
          <label className="text-sm">Sessions
            <input className="input mt-1 w-24" type="number" value={form.sessions} onChange={set('sessions')} /></label>
          <label className="text-sm">Price
            <input className="input mt-1 w-28" type="number" value={form.price} onChange={set('price')} /></label>
          <button className="btn-primary"
            onClick={() => dispatch({ type: 'buyPackage', patientId: p.id, pkg: form })}>
            Sell package
          </button>
        </div>
        {mine.length === 0 && <p className="mt-3 text-sm text-slate-500">No packages yet.</p>}
        <ul className="mt-3 space-y-3">
          {mine.map((pkg) => {
            const left = pkg.total - pkg.used;
            return (
              <li key={pkg.id} className="rounded-lg border border-slate-200 p-3">
                <p className="font-medium">{pkg.name} — {left}/{pkg.total} left
                  {pkg.price ? <span className="text-slate-500"> · {pkg.price}</span> : null}</p>
                <div className="mt-1 h-2 rounded bg-slate-100">
                  <div className="h-2 rounded bg-teal-600" style={{ width: `${pkg.total ? (pkg.used / pkg.total) * 100 : 0}%` }} />
                </div>
                <div className="mt-2 flex gap-2">
                  <button className="btn-soft" disabled={left <= 0}
                    onClick={() => dispatch({ type: 'usePackageSession', id: pkg.id })}>
                    Use one session
                  </button>
                  <a className="btn-soft" target="_blank" rel="noreferrer"
                    href={whatsappLink(p.phone, packageBalanceText(pkg, p.name))}>
                    WhatsApp balance
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
