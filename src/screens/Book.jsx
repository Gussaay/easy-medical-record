import React, { useState } from 'react';
import { useStore } from '../data/store.jsx';

// Public online booking page (share the link): parent picks a day
// and time, leaves name/phone/reason; the request lands in the
// clinic's appointments as 'requested' for staff to confirm by
// WhatsApp. Payment link (Paymob/InstaPay) can be pasted by staff
// into the confirmation message.
export default function Book() {
  const { dispatch } = useStore();
  const [form, setForm] = useState({ name: '', phone: '', date: '', time: '17:00', reason: '' });
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    const at = new Date(`${form.date}T${form.time}`).getTime();
    dispatch({
      type: 'book',
      appointment: {
        patientId: null, at, status: 'requested',
        reason: `${form.name} · ${form.phone} · ${form.reason}`,
        clinician: '',
      },
    });
    setDone(true);
  };

  if (done) {
    return (
      <main className="mx-auto max-w-md p-6 text-center" dir="rtl">
        <h1 className="text-xl font-bold">تم استلام طلب الحجز ✅</h1>
        <p className="mt-2 text-slate-600">سنؤكد الموعد برسالة واتساب على رقمك قريباً.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md p-6" dir="rtl">
      <h1 className="text-xl font-bold">حجز موعد · Book a visit</h1>
      <p className="mt-1 text-sm text-slate-500">اختر اليوم والوقت المناسب، وسنؤكد الحجز عبر واتساب.</p>
      <form className="mt-4 space-y-3" onSubmit={submit}>
        <input className="input w-full" required placeholder="اسم الطفل" value={form.name} onChange={set('name')} />
        <input className="input w-full" required placeholder="رقم الواتساب" value={form.phone} onChange={set('phone')} />
        <div className="flex gap-2">
          <input className="input flex-1" type="date" required value={form.date} onChange={set('date')} />
          <input className="input flex-1" type="time" required value={form.time} onChange={set('time')} />
        </div>
        <input className="input w-full" placeholder="سبب الزيارة (اختياري)" value={form.reason} onChange={set('reason')} />
        <button className="btn-primary w-full" type="submit">اطلب الحجز</button>
      </form>
    </main>
  );
}
