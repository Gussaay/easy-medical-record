import React, { useState } from 'react';
import { useStore } from '../data/store.jsx';

// Public clinic page + online booking (DigitalRace-style UX):
// clinic header, available-time chips, service chips, one-tap book.
// Requests land in appointments as 'requested' for WhatsApp confirm.
const SLOTS = ['16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00'];
const SERVICES = ['كشف', 'متابعة', 'استشارة', 'تطعيم', 'متابعة نمو'];

export default function Book() {
  const { state, dispatch } = useStore();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ name: '', phone: '', date: today, time: '17:00', service: 'كشف', reason: '' });
  const [done, setDone] = useState(false);
  const set = (k, v) => setForm({ ...form, [k]: v });
  const taken = new Set(
    (state.appointments || [])
      .filter((a) => new Date(a.at).toISOString().slice(0, 10) === form.date)
      .map((a) => new Date(a.at).toTimeString().slice(0, 5)),
  );

  const submit = (e) => {
    e.preventDefault();
    dispatch({
      type: 'book',
      appointment: {
        patientId: null,
        at: new Date(`${form.date}T${form.time}`).getTime(),
        status: 'requested',
        reason: `${form.service} · ${form.name} · ${form.phone}${form.reason ? ` · ${form.reason}` : ''}`,
        clinician: '',
      },
    });
    setDone(true);
  };

  if (done) {
    return (
      <main className="mx-auto max-w-md p-6 text-center" dir="rtl">
        <h1 className="text-xl font-bold">تم استلام طلب الحجز ✅</h1>
        <p className="mt-2 text-slate-600">
          {form.service} يوم {form.date} الساعة {form.time}. سنؤكد الموعد برسالة واتساب على رقمك قريباً.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md p-4" dir="rtl">
      <header className="rounded-2xl bg-teal-800 p-5 text-white">
        <h1 className="text-xl font-bold">{state.facilityName || 'عيادة الأطفال'}</h1>
        <p className="text-sm text-teal-100">طب أطفال · احجز موعدك أونلاين</p>
      </header>

      <form className="mt-4 space-y-4" onSubmit={submit}>
        <section>
          <h2 className="mb-2 font-semibold">خدمات العيادة</h2>
          <div className="flex flex-wrap gap-2">
            {SERVICES.map((s) => (
              <button type="button" key={s} onClick={() => set('service', s)}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${form.service === s ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {s}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">المواعيد المتاحة</h2>
          <input className="input mb-2 w-full" type="date" required min={today}
            value={form.date} onChange={(e) => set('date', e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {SLOTS.map((slot) => {
              const isTaken = taken.has(slot);
              return (
                <button type="button" key={slot} disabled={isTaken} onClick={() => set('time', slot)}
                  className={`rounded-xl px-4 py-2 font-semibold tabular-nums ${isTaken ? 'bg-slate-100 text-slate-300 line-through' : form.time === slot ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}>
                  {slot}
                </button>
              );
            })}
          </div>
        </section>

        <input className="input w-full" required placeholder="اسم الطفل"
          value={form.name} onChange={(e) => set('name', e.target.value)} />
        <input className="input w-full" required placeholder="رقم الواتساب"
          value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        <input className="input w-full" placeholder="سبب الزيارة (اختياري)"
          value={form.reason} onChange={(e) => set('reason', e.target.value)} />
        <button className="btn-primary w-full py-3 text-base" type="submit">
          احجز موعد — {form.service} {form.time}
        </button>
      </form>
    </main>
  );
}
