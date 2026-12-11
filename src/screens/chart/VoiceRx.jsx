import React, { useRef, useState } from 'react';
import { Card } from '../../components/ui.jsx';
import { draftPrescription, prescriptionText } from '../../lib/voiceRx.js';
import { whatsappLink } from '../../lib/recall.js';

// Voice-to-prescription: dictate in Arabic dialect or English, get a
// structured draft with weight-based doses, edit, confirm, send.
export default function VoiceRxTab({ p, dispatch }) {
  const latestWeight = [...(p.growth || [])].sort((a, b) => new Date(b.date) - new Date(a.date))[0]?.weight;
  const [weight, setWeight] = useState(latestWeight || '');
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const drafts = draftPrescription(text, Number(weight) || null);
  const rxText = prescriptionText(drafts.filter((d) => d.drug), p.name);

  const toggleMic = () => {
    if (listening) { recRef.current?.stop(); setListening(false); return; }
    if (!SR) return;
    const r = new SR();
    r.lang = 'ar-EG';
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      const said = Array.from(e.results).slice(e.resultIndex)
        .filter((x) => x.isFinal).map((x) => x[0].transcript.trim()).join('\n');
      if (said) setText((t) => (t ? `${t}\n${said}` : said));
    };
    r.onend = () => setListening(false);
    r.start();
    recRef.current = r;
    setListening(true);
  };

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="font-medium">Voice prescription · روشتة بالصوت</h3>
        <p className="text-sm text-slate-500">
          املِ الروشتة بالعامية أو الإنجليزية — سطر لكل دواء. الجرعات تُحسب بالوزن كمسودة،
          والطبيب يراجع ويؤكد قبل الإرسال.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-sm">
            Weight (kg)
            <input type="number" step="0.1" className="input mt-1 w-28" value={weight}
              onChange={(e) => setWeight(e.target.value)} />
          </label>
          <button className="btn-primary" onClick={toggleMic} disabled={!SR}>
            {listening ? '⏹ إيقاف' : '🎤 املِ الروشتة'}
          </button>
          {!SR && <span className="text-sm text-slate-500">المتصفح لا يدعم الإملاء — اكتب يدوياً.</span>}
        </div>
        <textarea className="input mt-3" rows={4} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={'باراسيتامول عند اللزوم\nمحلول الجفاف بعد كل مرة إسهال\nزنك مرة يومياً'} />
        {drafts.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {drafts.map((d, i) => (
              <li key={i} className={d.drug ? '' : 'text-amber-700'}>
                <span className="text-slate-400">“{d.dictated}” → </span>{d.suggestion}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-soft" disabled={!drafts.some((d) => d.drug)}
            onClick={() => dispatch({ type: 'addNote', note: { patientId: p.id, type: 'prescription', text: rxText } })}>
            Save to chart
          </button>
          <a className="btn-soft" target="_blank" rel="noreferrer"
            href={whatsappLink(p.phone, rxText)}>WhatsApp to parent</a>
          <button className="btn-soft" onClick={() => window.print()}>Print</button>
        </div>
      </Card>
    </div>
  );
}
