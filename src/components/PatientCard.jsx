import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Mark } from './Rail.jsx';

/**
 * The patient card: the MRN as a QR code, so check-in on the next visit is a
 * scan, not a search. It carries no clinical information.
 */
export default function PatientCard({ patient, facility, onClose }) {
  const [svg, setSvg] = useState('');
  useEffect(() => { QRCode.toString(patient.mrn, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#18233A', light: '#0000' } }).then(setSvg).catch(() => setSvg('')); }, [patient.mrn]);
  const print = () => { try { window.print(); } catch { /* blocked in some viewers */ } };
  return (
    <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4 print:bg-white print:p-0" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
        <div id="patient-card" className="bg-paper-sheet rounded-[10px] border border-rule shadow-xl print:shadow-none overflow-hidden aspect-[85.6/54] flex">
          <div className="flex-1 p-5 flex flex-col">
            <div className="flex items-center gap-2 text-ink-soft text-xs"><Mark className="h-5 w-5 text-ink" />{facility.name}</div>
            <div className="mt-auto">
              <div className="text-xl leading-tight">{patient.name}</div>
              <div className="num text-sm text-ink-soft mt-1">Born {patient.dob}</div>
              <div className="num text-lg tracking-wide mt-2">{patient.mrn}</div>
            </div>
          </div>
          <div className="w-[42%] bg-paper flex items-center justify-center p-4 border-s border-rule">
            {svg ? <div className="w-full aspect-square" dangerouslySetInnerHTML={{ __html: svg }} aria-label={`QR code for ${patient.mrn}`} role="img" /> : <span className="text-xs text-ink-faint">QR</span>}
          </div>
        </div>
        <div className="mt-3 flex gap-2 print:hidden">
          <button className="btn-pen" onClick={print}>Print card</button>
          <button className="btn-line" onClick={onClose}>Close</button>
          <span className="text-xs text-white/90 self-center">Shows the record number only, no medical details.</span>
        </div>
      </div>
    </div>
  );
}
