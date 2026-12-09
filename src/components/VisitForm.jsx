import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isVisible, rangeStatus, normalRange, missingRequired, raisedFlags, computeAll, label } from '../lib/templateEngine.js';
import { weightForAgeZ, wfaBand } from '../lib/growth.js';
import { LEVEL_COLOR } from './ui.jsx';

const COMPUTE = { wfaZ: (v, c) => (v.weight ? weightForAgeZ(Number(v.weight), c.sex, c.ageMonths) : null) };

function Field({ f, value, onChange, ctx, lang, computed }) {
  const L = label(f.label, lang);
  if (f.type === 'computed') {
    const v = computed[f.id];
    return (
      <div className="py-3">
        <div className="text-sm text-ink-soft">{L}</div>
        <div className="num text-vital mt-1" dir="ltr" style={{ textAlign: 'start' }}>{v == null ? <span className="text-ink-faint text-base font-normal">Enter weight</span> : <>{v > 0 ? '+' : ''}{v.toFixed(1)} <span className="text-base text-ink-soft">{wfaBand(v)}</span></>}</div>
      </div>
    );
  }
  if (f.type === 'number') {
    const st = rangeStatus(f, value, ctx), range = normalRange(f, ctx);
    const color = st ? (f.id === 'spo2' || f.id === 'muac' ? LEVEL_COLOR.emergency : LEVEL_COLOR.priority) : null;
    return (
      <label className="block py-3">
        <span className="text-sm text-ink-soft">{L}{f.required && <span className="text-triage-emergency"> *</span>}</span>
        <span className="mt-1 flex items-baseline gap-2">
          <input type="number" inputMode="decimal" step={f.step || 1} value={value ?? ''} onChange={(e) => onChange(e.target.value)}
            dir="ltr" className="num min-w-0 w-24 md:w-32 bg-transparent text-vital border-0 border-b-2 focus:outline-none px-0" style={{ borderColor: color || 'rgb(var(--rule))' }} aria-invalid={Boolean(st)} />
          <span className="text-ink-soft">{f.unit}</span>
        </span>
        {range && <span className="block text-xs mt-1" style={{ color: color || 'rgb(var(--ink-faint))' }}>{st ? `${st === 'low' ? 'Below' : 'Above'} the usual ${range[0]} to ${range[1]} for this age` : `Usual ${range[0]} to ${range[1]}`}</span>}
      </label>
    );
  }
  if (f.type === 'multi' || f.type === 'choice') {
    const arr = f.type === 'multi' ? value || [] : value ? [value] : [];
    const toggle = (v) => onChange(f.type === 'multi' ? (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]) : v === value ? '' : v);
    return (
      <fieldset className="py-3">
        <legend className="text-sm text-ink-soft">{L}{f.required && <span className="text-triage-emergency"> *</span>}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {f.options.map((o) => {
            const on = arr.includes(o.value);
            return <button type="button" key={o.value} aria-pressed={on} onClick={() => toggle(o.value)}
              className={`rounded-slip border px-3 min-h-[40px] text-sm text-start ${on ? 'border-pen bg-pen text-white' : 'border-rule bg-paper-sheet hover:border-ink-faint'}`}>{label(o.label, lang)}</button>;
          })}
        </div>
      </fieldset>
    );
  }
  if (f.type === 'boolean') {
    return (
      <label className="flex items-center gap-3 py-3 cursor-pointer">
        <input type="checkbox" className="h-5 w-5 accent-[#2B3FB4]" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        <span>{L}</span>
      </label>
    );
  }
  return (
    <label className="block py-3">
      <span className="text-sm text-ink-soft">{L}{f.required && <span className="text-triage-emergency"> *</span>}</span>
      {f.type === 'longtext'
        ? <textarea rows="3" className="field h-auto py-2 mt-1" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
        : <input className="field mt-1" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

export default function VisitForm({ template, patient, ctx, initial, onSign, canSign, values: controlled, onValues, signLabel, highlight = {}, getChecks }) {
  const { i18n, t } = useTranslation();
  const lang = i18n.language;
  // An unsigned visit survives a closed app or a flat battery: the draft is
  // kept on this device per patient and picked up again, and cleared when
  // the visit is signed. (Uncontrolled use only; telemedicine passes its
  // own values in.)
  const draftKey = !controlled && patient?.id ? `emr-visit-draft:${patient.id}:${template.id || 'visit'}` : null;
  const [restored, setRestored] = useState(false);
  const [own, setOwn] = useState(() => {
    if (initial && Object.keys(initial).length) return initial;
    if (draftKey) {
      try {
        const saved = JSON.parse(localStorage.getItem(draftKey));
        if (saved && Object.keys(saved).length) { setTimeout(() => setRestored(true), 0); return saved; }
      } catch { /* no draft */ }
    }
    return initial || {};
  });
  useEffect(() => {
    if (draftKey) { try { localStorage.setItem(draftKey, JSON.stringify(own)); } catch { /* storage full */ } }
  }, [own, draftKey]);
  const values = controlled || own;
  const setValues = (fn) => { const next = typeof fn === 'function' ? fn(values) : fn; if (onValues) onValues(next); else setOwn(next); };
  const [tried, setTried] = useState(false);
  const computed = useMemo(() => computeAll(template, values, ctx, COMPUTE), [template, values, ctx]);
  const all = { ...values, ...computed };
  const flags = raisedFlags(template, all, ctx);
  const missing = missingRequired(template, values, ctx);
  const checks = getChecks ? getChecks(all) : [];
  const [acked, setAcked] = useState({});
  const blocking = checks.filter((c) => c.level === 'critical' && !acked[c.id]);
  const sections = template.sections.map((s) => ({ ...s, fields: s.fields.filter((f) => isVisible(f, values, ctx)) })).filter((s) => s.fields.length);

  return (
    <div className="grid lg:grid-cols-[160px_1fr] gap-6">
      <nav className="hidden lg:block sticky top-40 self-start text-sm" aria-label="Sections">
        <ol className="border-s border-rule">
          {sections.map((s) => {
            const left = s.fields.filter((f) => missing.includes(f.id)).length;
            return <li key={s.id}><a href={`#sec-${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`sec-${s.id}`)?.scrollIntoView({ behavior: 'smooth' }); }} className="flex justify-between ps-3 py-1.5 -ms-px border-s-2 border-transparent hover:border-pen hover:text-pen">{label(s.title, lang)}{left > 0 && <span className="num text-ink-faint">{left}</span>}</a></li>;
          })}
        </ol>
      </nav>
      {restored && (
        <p role="status" className="mb-4 text-sm rounded-lg bg-pen-wash text-pen px-4 py-3 flex flex-wrap items-center gap-3">
          <span className="flex-1">Picked up your unsaved draft of this visit from this device.</span>
          <button type="button" className="font-medium underline" onClick={() => { try { localStorage.removeItem(draftKey); } catch { /* noop */ } setOwn({}); setRestored(false); }}>Discard the draft</button>
        </p>
      )}
      <form onSubmit={(e) => { e.preventDefault(); setTried(true); if (!missing.length && !blocking.length) { if (draftKey) { try { localStorage.removeItem(draftKey); } catch { /* noop */ } } onSign(all, flags.map((f) => f.id)); } }}>
        {flags.length > 0 && (
          <div role="status" className="mb-4 border-s-4 card px-4 py-3" style={{ borderInlineStartColor: LEVEL_COLOR[flags[0].level] }}>
            {flags.map((f) => <p key={f.id} className="text-sm" style={{ color: LEVEL_COLOR[f.level] }}><span className="font-medium">{t(f.level)}:</span> {label(f.label, lang)}</p>)}
          </div>
        )}
        {sections.map((s) => (
          <section key={s.id} id={`sec-${s.id}`} className="card px-5 pt-4 pb-2 mb-4 scroll-mt-40">
            <h3 className="font-medium text-[17px]">{label(s.title, lang)}</h3>
            <div className={s.id === 'vitals' ? 'grid grid-cols-2 md:grid-cols-3 gap-x-6' : 'ruled'}>
              {s.fields.map((f) => <div key={f.id} className={highlight[f.id] ? 'bg-pen-wash/60 -mx-2 px-2 rounded-slip transition-colors' : ''}><Field f={f} value={values[f.id]} onChange={(v) => setValues((x) => ({ ...x, [f.id]: v }))} ctx={ctx} lang={lang} computed={computed} /></div>)}
            </div>
          </section>
        ))}
        {checks.length > 0 && (
          <section aria-label="Before you sign" className="mb-4 card px-5 py-4">
            <h3 className="font-medium">Before you sign</h3>
            <ul className="mt-2 space-y-2">
              {checks.map((c) => (
                <li key={c.id} className="text-sm flex gap-3">
                  <span className="mt-1.5 h-2 w-2 rounded-full shrink-0" style={{ background: c.level === 'critical' ? LEVEL_COLOR.emergency : c.level === 'warning' ? LEVEL_COLOR.priority : '#2B3FB4' }} />
                  <span className="flex-1">{c.text}
                    {c.level === 'critical' && <label className="flex items-center gap-2 mt-1 text-ink-soft"><input type="checkbox" checked={Boolean(acked[c.id])} onChange={(e) => setAcked((a) => ({ ...a, [c.id]: e.target.checked }))} />I have checked this</label>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="sticky bottom-16 md:bottom-0 bg-paper/95 backdrop-blur border-t border-rule py-3 flex flex-wrap items-center gap-3">
          <button className="btn-pen" disabled={!canSign} title={canSign ? '' : 'Only a clinician can sign a visit'}>{signLabel || t('signVisit')}</button>
          {tried && blocking.length > 0 && <span className="text-sm text-triage-emergency">Tick the safety check above to sign.</span>}
          {tried && missing.length > 0 && <span className="text-sm text-triage-priority">{t('missing')}: {missing.length}. Fill the fields marked * to sign.</span>}
          {!tried && <span className="text-sm text-ink-faint">Signing locks the visit. Later changes are added as amendments.</span>}
        </div>
      </form>
    </div>
  );
}
