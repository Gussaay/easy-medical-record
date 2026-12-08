import React from 'react';
import { useTranslation } from 'react-i18next';
import { effectiveLevel } from '../lib/triage.js';

export const LEVEL_COLOR = { emergency: '#C8102E', priority: '#D97000', routine: '#2E7D4F' };

export function LevelTag({ ticket, level }) {
  const { t } = useTranslation();
  const l = level || (ticket?.triage ? effectiveLevel(ticket) : null);
  if (!l) return <span className="text-xs text-ink-faint">Not triaged</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: LEVEL_COLOR[l] }}>
      <span className="h-2 w-2 rounded-full" style={{ background: LEVEL_COLOR[l] }} />{t(l)}
    </span>
  );
}

export function PageHead({ title, children, sub }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 px-5 md:px-8 pt-6 pb-4">
      <div>
        <h1 className="text-[26px] font-normal tracking-tight">{title}</h1>
        {sub && <p className="text-ink-soft text-sm mt-1">{sub}</p>}
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </header>
  );
}

export function NoAccess() {
  const { t } = useTranslation();
  return <p className="px-8 py-16 text-ink-soft max-w-md">{t('noAccess')}</p>;
}
