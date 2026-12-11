import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useStore } from '../data/store.jsx';

// Parent intake form shared by link before the visit. Answers are
// saved as a chart note for the clinician to review — nothing here
// changes the record directly.
export default function Intake() {
  const { id } = useParams();
  const { state, dispatch } = useStore();
  const patient = state.patients.find((p) => p.id === id);
  const [form, setForm] = useState({ reason: '', fever: '', feeding: '', medicines: '', allergies: '', questions: '' });
  const [sent, setSent] = useState(false);

  if (!patient) return <div className="p-8 text-center">Link not recognised. Please contact the clinic.</div>;
  if (sent) return <div className="p-8 text-center"><h1 className="text-xl font-medium">شكراً لكم</h1><p className="mt-2 text-ink-soft">تم إرسال النموذج إلى العيادة.</p></div>;

  const field = (key, label, rows = 1) => (
    <label className="block text-sm font-medium">
      {label}
      {rows > 1
        ? <textarea className="input mt-1 w-full" rows={rows} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        : <input className="input mt-1 w-full" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />}
    </label>
  );

  return (
    <div className="max-w-lg mx-auto p-6 space-y-4">
      <h1 className="text-xl font-medium">نموذج ما قبل الزيارة — {patient.name}</h1>
      {field('reason', 'سبب الزيارة', 2)}
      {field('fever', 'هل توجد حرارة؟ كم ومتى بدأت؟')}
      {field('feeding', 'الأكل والشرب والتبول اليوم')}
      {field('medicines', 'أدوية يأخذها حالياً', 2)}
      {field('allergies', 'حساسيات معروفة')}
      {field('questions', 'أسئلة للطبيب', 2)}
      <button className="btn-pen w-full" onClick={() => {
        dispatch({
          type: 'addNote',
          note: {
            patientId: patient.id, type: 'parent-intake',
            text: Object.entries(form).filter(([, v]) => v.trim()).map(([k, v]) => `${k}: ${v}`).join('\n'),
          },
        });
        setSent(true);
      }}>إرسال إلى العيادة</button>
    </div>
  );
}
