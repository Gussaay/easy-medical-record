import React, { useState } from 'react';
import { Card } from '../../components/ui.jsx';
import { milestonesForAge, growthFaltering, allergyActionPlan, vaccineCertificate } from '../../lib/wellChild.js';
import { whatsappLink } from '../../lib/recall.js';

// Well-child tab: milestones for age, growth-faltering alert,
// allergy action plan for parents, printable vaccine certificate,
// and a parent intake link to share before the visit.
export default function WellChildTab({ p, state, dispatch }) {
  const { months, due, next } = milestonesForAge(p.dob);
  const faltering = growthFaltering(p);
  const cert = vaccineCertificate(p, state.encounters);
  const [checked, setChecked] = useState({});
  const intakeUrl = `${window.location.origin}${window.location.pathname}#/intake/${p.id}`;

  return (
    <div className="space-y-4">
      {faltering && (
        <p role="alert" className="rounded-lg bg-amber-50 text-amber-900 text-sm px-4 py-3">
          {faltering.level === 'underweight'
            ? `Weight-for-age z ${faltering.latest.toFixed(2)} (below −2) — assess nutrition and causes.`
            : `Growth faltering: weight-for-age z fell from ${faltering.previous.toFixed(2)} to ${faltering.latest.toFixed(2)} — review feeding and illness.`}
        </p>
      )}

      <Card>
        <h3 className="font-medium">Developmental milestones · مراحل النمو ({months} months)</h3>
        {due.slice(-2).map((band) => (
          <div key={band.byMonths} className="mt-3">
            <p className="text-sm font-medium">By {band.byMonths} months</p>
            <div className="mt-1 space-y-1">
              {band.items.map((item) => (
                <label key={item} className="flex gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={!!checked[item]}
                    onChange={() => setChecked({ ...checked, [item]: !checked[item] })} />
                  {item}
                </label>
              ))}
            </div>
          </div>
        ))}
        {next && <p className="text-sm text-ink-soft mt-3">Next band ({next.byMonths} months): {next.items.join(' · ')}</p>}
        <button className="btn-line mt-3" onClick={() => dispatch({
          type: 'addNote',
          note: { patientId: p.id, type: 'milestones', text: `Milestones checked at ${months} months: ${Object.keys(checked).filter((k) => checked[k]).join(', ') || 'none ticked'}` },
        })}>Save milestone check to notes</button>
      </Card>

      <Card>
        <h3 className="font-medium">Allergy action plan · خطة الحساسية</h3>
        <pre className="whitespace-pre-wrap text-sm mt-2 font-sans">{allergyActionPlan(p)}</pre>
        <div className="flex gap-2 mt-3">
          <a className="btn-line" href={whatsappLink(p, allergyActionPlan(p))} target="_blank" rel="noreferrer">Send on WhatsApp</a>
          <button className="btn-line" onClick={() => window.print()}>Print</button>
        </div>
      </Card>

      <Card>
        <h3 className="font-medium">Vaccination certificate · شهادة التطعيمات</h3>
        <p className="text-sm text-ink-soft">{cert.child} · born {cert.dob} · {cert.mrn}</p>
        <table className="tbl mt-2">
          <thead><tr><th>Vaccine</th><th>Dose</th><th>Due (weeks)</th><th>Given</th></tr></thead>
          <tbody>
            {cert.rows.map((r) => (
              <tr key={`${r.vaccine}-${r.dose}`}>
                <td>{r.vaccine}</td><td className="num">{r.dose}</td><td className="num">{r.dueWeeks}</td>
                <td>{r.given ? '✓' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn-line mt-3" onClick={() => window.print()}>Print certificate</button>
      </Card>

      <Card>
        <h3 className="font-medium">Parent intake form · نموذج الأهل قبل الزيارة</h3>
        <p className="text-sm text-ink-soft mt-1">Share this link; answers arrive as a note in the chart.</p>
        <p className="num text-sm break-all mt-2">{intakeUrl}</p>
        <a className="btn-line mt-3 inline-block" target="_blank" rel="noreferrer"
          href={whatsappLink(p, `مرحباً، يرجى تعبئة نموذج ما قبل الزيارة لـ${p.name}: ${intakeUrl}`)}>
          Send intake link on WhatsApp
        </a>
      </Card>
    </div>
  );
}
