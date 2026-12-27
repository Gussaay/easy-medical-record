import React from 'react';
import { FACILITY } from '../data/store.jsx';
import { ageLabel } from '../lib/growth.js';

// PrintSheet: the paper a family takes home — prescription, visit summary,
// lab results, referral letter, chart summary. It renders off-screen and
// becomes the only visible thing when printing (see @media print in
// index.css). Call printSheet() after setting the state that shows it.

export const printSheet = () => setTimeout(() => window.print(), 80);

export default function PrintSheet({ title, patient, sub, children, foot, facilityName }) {
  if (!patient) return null;
  return (
    <div id="print-sheet" aria-hidden="true">
      <div style={{ borderBottom: '2pt solid #000', paddingBottom: '6pt', marginBottom: '8pt' }}>
        <div style={{ fontSize: '17px', fontWeight: 600 }}>{facilityName || FACILITY.name}</div>
        <div style={{ fontSize: '13px' }}>{title}</div>
      </div>
      <div style={{ display: 'flex', gap: '16pt', flexWrap: 'wrap', marginBottom: '8pt' }}>
        <span><b>{patient.name}</b></span>
        <span>MRN {patient.mrn}</span>
        <span>{ageLabel(patient.dob)}</span>
        <span>{patient.sex === 'female' ? 'Girl' : 'Boy'}</span>
        {sub && <span>{sub}</span>}
        <span style={{ marginInlineStart: 'auto' }}>{new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      </div>
      {children}
      <div style={{ marginTop: '14pt', borderTop: '0.5pt solid #bbb', paddingTop: '6pt', fontSize: '11px' }}>
        {foot || 'Printed from Easy Medical Record. This paper is part of the child’s medical record.'}
      </div>
    </div>
  );
}

/** A titled block inside a sheet. */
export function SheetSection({ title, children }) {
  return (
    <div style={{ marginTop: '10pt' }}>
      <div style={{ fontWeight: 600, marginBottom: '3pt' }}>{title}</div>
      {children}
    </div>
  );
}
