import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { effectiveLevel } from '../lib/triage.js';

export const LEVEL_COLOR = { emergency: '#C8102E', priority: '#D97000', routine: '#2E7D4F' };

// One stroke icon set, 24px grid, 1.6 stroke.
export const ICONS = {
  home: 'M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  flow: 'M4 6h16M4 12h10M4 18h6',
  patients: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 8c0-3 2.2-5 5-5s5 2 5 5M16 11a2.5 2.5 0 1 0 0-5M16 14c2.5 0 4.5 1.8 4.5 4.5',
  calendar: 'M5 6h14v13H5zM5 10h14M9 3v5M15 3v5',
  video: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
  chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  bed: 'M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 12a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  flask: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 15h9',
  pill: 'M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7zM7 10l7 7',
  box: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  chart: 'M5 19V11M10 19V5M15 19v-6M20 19V9',
  report: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9s1.3-6.3 3.8-9Z',
  heart: 'M12 20s-7.5-4.5-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.5-7.5 10-7.5 10Z',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  clip: 'M21 11.5 12.5 20a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L10.2 17.7a1.7 1.7 0 0 1-2.4-2.4L15.5 7.6',
  note: 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3',
  syringe: 'M18 2l4 4M16 4l4 4M19 5l-9.5 9.5M14 6l4 4M11 9l4 4M4 20l3.5-3.5M9.5 14.5 6 18l-2-2 3.5-3.5',
  program: 'M4 19h16M6 15l4-4 3 3 5-6',
  stethoscope: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2M20 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  chevron: 'M9 6l6 6-6 6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  check: 'M5 12.5 10 17l9-10',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  wifi: 'M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01M2 9a14.5 14.5 0 0 1 20 0',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5',
  dict: 'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h8M8 11h6',
  form: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h4',
  shield: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
};

export const Icon = ({ name, d, className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d || ICONS[name]} /></svg>
);

export function LevelTag({ ticket, level }) {
  const { t } = useTranslation();
  const l = level || (ticket?.triage ? effectiveLevel(ticket) : null);
  if (!l) return <span className="badge-gray">Not triaged</span>;
  const cls = { emergency: 'badge-red', priority: 'badge-amber', routine: 'badge-green' }[l];
  return <span className={cls}><span className="h-1.5 w-1.5 rounded-full bg-current" />{t(l)}</span>;
}

export function PageHead({ title, children, sub, eyebrow }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 px-5 md:px-8 pt-7 pb-5">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <h1 className="text-[24px] md:text-[28px] font-bold leading-tight">{title}</h1>
        {sub && <p className="text-ink-soft text-sm mt-1">{sub}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </header>
  );
}

export function NoAccess() {
  const { t } = useTranslation();
  return (
    <div className="px-8 py-20 max-w-md">
      <div className="h-11 w-11 rounded-xl bg-paper-grid grid place-items-center text-ink-soft"><Icon name="shield" /></div>
      <p className="mt-4 text-ink-soft">{t('noAccess')}</p>
    </div>
  );
}

export function Card({ title, action, children, className = '', pad = true, icon }) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <div className="card-head">
          <h2 className="card-title flex items-center gap-2">{icon && <span className="text-ink-faint"><Icon name={icon} className="h-4 w-4" /></span>}{title}</h2>
          {action}
        </div>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

export function Empty({ icon = 'note', title, children, action }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-6">
      <div className="h-[72px] w-[72px] rounded-full bg-pen-wash grid place-items-center text-pen"><Icon name={icon} /></div>
      {title && <p className="mt-3 font-medium">{title}</p>}
      {children && <p className="mt-1 text-sm text-ink-soft max-w-xs">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone, icon, to }) {
  const color = { red: 'text-triage-emergency', amber: 'text-triage-priority', green: 'text-triage-routine' }[tone] || '';
  return (
    <div className="card p-4 flex items-start gap-3">
      {icon && <div className="h-9 w-9 rounded-lg bg-pen-wash text-pen grid place-items-center"><Icon name={icon} className="h-[18px] w-[18px]" /></div>}
      <div className="min-w-0">
        <div className="text-[12.5px] text-ink-soft">{label}</div>
        <div className={`num text-[26px] leading-tight font-medium ${color}`}>{value}</div>
        {hint && <div className="text-xs text-ink-faint mt-0.5">{hint}</div>}
      </div>
    </div>
  );
}

const TONES = ['linear-gradient(135deg,#2457F5,#7AA2FF)', 'linear-gradient(135deg,#123A9E,#3A68F7)', 'linear-gradient(135deg,#0A6B50,#14B88A)', 'linear-gradient(135deg,#B45309,#E88B2E)'];
export function Avatar({ name = '', size = 40, sex }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const tone = TONES[(name.charCodeAt(0) + name.length) % TONES.length];
  return (
    <span className="inline-grid place-items-center rounded-full font-medium text-white shrink-0" style={{ width: size, height: size, background: tone, fontSize: size * 0.38 }} aria-hidden="true" data-sex={sex}>{initials}</span>
  );
}

/** A side sheet. Esc and the backdrop close it. */
export function Drawer({ title, sub, onClose, children, footer, width = 'max-w-lg' }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/30 backdrop-blur-[1px]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`slidein h-full w-full ${width} bg-paper-sheet shadow-pop flex flex-col`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-rule">
          <div><h2 className="text-lg font-medium">{title}</h2>{sub && <p className="text-sm text-ink-soft mt-0.5">{sub}</p>}</div>
          <button className="btn-ghost h-9 w-9 px-0" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-rule bg-paper-raised flex flex-wrap gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className = '' }) {
  return (
    <div role="tablist" className={`flex gap-1 overflow-x-auto border-b border-rule ${className}`}>
      {tabs.map(([id, label, count]) => (
        <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={`relative h-10 px-3 text-sm whitespace-nowrap ${value === id ? 'text-pen font-medium after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:bg-pen after:rounded-full' : 'text-ink-soft hover:text-ink'}`}>
          {label}{count != null && <span className={`ms-1.5 num text-xs ${value === id ? 'text-pen' : 'text-ink-faint'}`}>{count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Field = ({ label, children, className = '', hint }) => (
  <label className={`block text-sm ${className}`}><span className="text-ink-soft">{label}</span><div className="mt-1">{children}</div>{hint && <span className="block text-xs text-ink-faint mt-1">{hint}</span>}</label>
);

export const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtTime = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const fmtDateTime = (ms) => `${fmtDate(ms)}, ${fmtTime(ms)}`;
export const since = (ms, now = Date.now()) => {
  const m = Math.round((now - ms) / 60000);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h`;
  return `${Math.floor(h / 24)} d`;
};
