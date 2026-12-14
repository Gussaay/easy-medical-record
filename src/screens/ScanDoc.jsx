// Scan a paper document: Tesseract OCR on the device first (free,
// private), then Google Gemini structures and corrects it into editable
// fields. Nothing is saved until the doctor reviews and confirms.
import React, { useRef, useState } from 'react';
import { PageHead } from '../components/ui.jsx';

async function tesseract(file, onProgress) {
  if (!window.Tesseract) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  const { data } = await window.Tesseract.recognize(file, 'ara+eng', {
    logger: (m) => { if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100)); },
  });
  return data.text;
}

async function geminiStructure(apiKey, imageB64, mime, ocrText) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inlineData: { mimeType: mime, data: imageB64 } },
            { text: `Extract this medical document into JSON only, no markdown: {"patientName":"","age":"","weightKg":"","diagnosis":"","tables":[{"title":"","headers":[""],"rows":[[""]]}],"labs":[{"test":"","value":"","unit":""}],"notes":""}. Preserve every table exactly: same columns in same order, same rows, empty cells as empty strings, never merge or drop a column. Use the image as truth; this on-device OCR may help: ${ocrText.slice(0, 4000)}` },
          ],
        }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const j = await res.json();
  return JSON.parse(j.candidates[0].content.parts[0].text);
}

export default function ScanDoc() {
  const [img, setImg] = useState(null);
  const [ocr, setOcr] = useState('');
  const [progress, setProgress] = useState(null);
  const [fields, setFields] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [key, setKey] = useState(() => localStorage.getItem('emr-gemini-key') || '');
  const fileRef = useRef(null);

  const onFile = async (file) => {
    if (!file) return;
    setError(''); setFields(null); setOcr('');
    setImg(URL.createObjectURL(file));
    setBusy('Tesseract يقرأ على الجهاز…');
    try {
      const text = await tesseract(file, setProgress);
      setOcr(text);
      if (key.trim()) {
        localStorage.setItem('emr-gemini-key', key.trim());
        setBusy('Gemini ينظّم ويصحح…');
        const b64 = await new Promise((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result).split(',')[1]);
          r.readAsDataURL(file);
        });
        setFields(await geminiStructure(key.trim(), b64, file.type || 'image/jpeg', text));
      }
    } catch (e) { setError(String(e.message || e)); }
    setBusy(''); setProgress(null);
  };

  const set = (k, v) => setFields({ ...fields, [k]: v });
  const save = () => {
    const saved = JSON.parse(localStorage.getItem('emr-scanned-docs') || '[]');
    saved.push({ at: new Date().toISOString(), fields, ocr });
    localStorage.setItem('emr-scanned-docs', JSON.stringify(saved));
    setError('اتحفظت في المستندات الممسوحة بعد مراجعتك ✓');
  };

  return (
    <div className="pb-24">
      <PageHead eyebrow="OCR" title="مسح مستند ورقي" sub="Tesseract على الجهاز ثم Gemini للتنظيم — راجع قبل الحفظ" />
      <div className="space-y-4 px-5 md:px-8">
        <label className="card block p-4">
          <span className="text-sm font-bold">مفتاح Gemini (يبقى على الجهاز)</span>
          <input type="password" className="field mt-1" dir="ltr" value={key}
            onChange={(e) => setKey(e.target.value)} placeholder="Google AI Studio key" />
        </label>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden"
          onChange={(e) => onFile(e.target.files[0])} />
        <button className="btn-primary w-full" onClick={() => fileRef.current.click()}>📷 صوّر أو اختر مستنداً</button>
        {img && <img src={img} alt="المستند" className="max-h-80 w-full rounded-2xl object-contain" />}
        {busy && <p className="text-sm font-bold">{busy} {progress !== null ? `${progress}%` : ''}</p>}
        {error && <p className="text-sm font-bold">{error}</p>}
        {ocr && (
          <details className="card p-4">
            <summary className="cursor-pointer text-sm font-bold">نص Tesseract الخام</summary>
            <pre className="mt-2 whitespace-pre-wrap text-xs">{ocr}</pre>
          </details>
        )}
        {fields && (
          <section className="card space-y-3 p-4">
            {[['patientName', 'اسم الطفل'], ['age', 'العمر'], ['weightKg', 'الوزن كجم'], ['diagnosis', 'التشخيص'], ['notes', 'ملاحظات']].map(([k, label]) => (
              <label key={k} className="block text-sm font-bold">{label}
                <input className="field mt-1" value={fields[k] || ''} onChange={(e) => set(k, e.target.value)} />
              </label>
            ))}
            {(fields.labs || []).map((l, i) => (
              <div key={i} className="grid grid-cols-3 gap-2">
                <input className="field" value={l.test || ''} onChange={(e) => { const labs = [...fields.labs]; labs[i] = { ...l, test: e.target.value }; set('labs', labs); }} />
                <input className="field" value={l.value || ''} onChange={(e) => { const labs = [...fields.labs]; labs[i] = { ...l, value: e.target.value }; set('labs', labs); }} />
                <input className="field" value={l.unit || ''} onChange={(e) => { const labs = [...fields.labs]; labs[i] = { ...l, unit: e.target.value }; set('labs', labs); }} />
              </div>
            ))}
            {(fields.tables || []).map((tb, ti) => (
              <div key={ti} className="overflow-x-auto">
                {tb.title && <p className="mb-1 text-sm font-bold">{tb.title}</p>}
                <table className="tbl w-full">
                  <thead><tr>{(tb.headers || []).map((h, hi) => (
                    <th key={hi}><input className="field font-bold" value={h || ''}
                      onChange={(e) => { const tables = [...fields.tables]; const headers = [...tb.headers]; headers[hi] = e.target.value; tables[ti] = { ...tb, headers }; set('tables', tables); }} /></th>
                  ))}</tr></thead>
                  <tbody>{(tb.rows || []).map((row, ri) => (
                    <tr key={ri}>{row.map((cell, ci) => (
                      <td key={ci}><input className="field" value={cell || ''}
                        onChange={(e) => { const tables = [...fields.tables]; const rows = tb.rows.map((r) => [...r]); rows[ri][ci] = e.target.value; tables[ti] = { ...tb, rows }; set('tables', tables); }} /></td>
                    ))}</tr>
                  ))}</tbody>
                </table>
              </div>
            ))}
            <button className="btn-primary w-full" onClick={save}>حفظ بعد المراجعة</button>
          </section>
        )}
      </div>
    </div>
  );
}
