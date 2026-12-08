import React from 'react';
export const SectionHead = ({ title, sub, children }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
    <div><h2 className="text-lg font-medium">{title}</h2>{sub && <p className="text-sm text-ink-soft">{sub}</p>}</div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);
export const flagBadge = (flag) => flag && <span className={flag === 'critical' || flag === 'abnormal' ? 'badge-red' : 'badge-amber'}>{flag === 'high' ? 'High' : flag === 'low' ? 'Low' : flag === 'critical' ? 'Critical' : 'Abnormal'}</span>;
