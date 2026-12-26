import React, { useEffect, useMemo, useState } from 'react';

// Patient portal (approved preview 2026-12-14, telederm-inspired flow):
// register/retrieve by WhatsApp, complaint + photos, slot held 30 min,
// Bankak/PayPal receipt, awaiting confirmation, follow-up policy.
// Local only: requests persist in localStorage 'emr-portal-requests'.
// No backend claim — reception confirmation happens outside this screen.
const KEY = 'emr-portal-requests';
const SLOTS = ['16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00'];
const STEPS = ['التسجيل', 'الشكوى', 'الموعد', 'الدفع', 'التأكيد'];
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const save = (r) => localStorage.setItem(KEY, JSON.stringify(r));

function readFiles(files, set) {
  [...files].slice(0, 6).forEach((f) => {
    const rd = new FileReader();
    rd.onload = () => set((p) => [...p, { name: f.name, url: rd.result }].slice(0, 6));
    rd.readAsDataURL(f);
  });
}

export default function Portal() {
  const today = new Date().toISOString().slice(0, 10);
  const [mode, setMode] = useState('new'); // new | retrieve
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ name: '', whatsapp: '', age: '', complaint: '', date: today, time: '', call: 'واتساب', pay: 'بنكك' });
  const [photos, setPhotos] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [holdUntil, setHoldUntil] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [mine, setMine] = useState([]);
  const [msg, setMsg] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const holdLeft = holdUntil ? Math.max(0, Math.floor((holdUntil - now) / 1000)) : 0;
  const holdLabel = `${String(Math.floor(holdLeft / 60)).padStart(2, '0')}:${String(holdLeft % 60).padStart(2, '0')}`;

  const retrieve = () => {
    const found = load().filter((r) => r.whatsapp.replace(/\D/g, '').endsWith(form.whatsapp.replace(/\D/g, '').slice(-9)));
    setMine(found);
    setMsg(found.length ? `وجدنا ${found.length} طلباً برقمك.` : 'لا يوجد طلب سابق بهذا الرقم. سجّل كمريض جديد.');
  };

  const pickSlot = (time) => { set('time', time); setHoldUntil(Date.now() + 30 * 60 * 1000); };

  const submit = () => {
    const req = { id: `portal-${Date.now()}`, ...form, photos: photos.map((p) => p.name), receipt: receipt?.name || '', status: 'بانتظار التأكيد', at: new Date().toISOString(), followUp: 'متابعة مجانية أسبوعان، ثم نصف القيمة لشهر' };
    save([req, ...load()]); setMine([req]); setStep(4);
  };

  const canNext = [form.name && form.whatsapp.length >= 9, form.complaint.trim().length > 3, form.time && holdLeft > 0, receipt][step];

  return (
    <main dir="rtl" className="mx-auto max-w-2xl px-4 py-6 space-y-4">
      <header className="rounded-3xl bg-gradient-to-l from-pen to-pen-deep p-6 text-white shadow">
        <h1 className="text-2xl font-bold">بوابة المريض</h1>
        <p className="text-sm text-violet-100 mt-1">احجز استشارتك، ارفع الصور والتحاليل، وتابع الوصفات والتقارير من مكان واحد.</p>
        <ol className="mt-4 flex justify-between text-[11px] sm:text-xs">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-col items-center gap-1">
              <span className={`grid h-7 w-7 place-items-center rounded-full font-bold ${i <= step ? 'bg-white text-pen' : 'bg-white/25 text-white'}`}>{i + 1}</span>{s}
            </li>
          ))}
        </ol>
      </header>

      {step < 4 && (
        <section className="card p-5 space-y-4">
          {step === 0 && (<>
            <div className="flex gap-2">
              {[['new', 'مريض جديد'], ['retrieve', 'مسجل من قبل']].map(([m, label]) => (
                <button key={m} onClick={() => setMode(m)} className={`flex-1 rounded-2xl py-2.5 font-semibold ${mode === m ? 'bg-pen text-white' : 'bg-pen-wash text-pen'}`}>{label}</button>
              ))}
            </div>
            {mode === 'new' ? (<>
              <label className="block text-sm">اسم الطفل<input className="field mt-1" value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
              <label className="block text-sm">العمر<input className="field mt-1" value={form.age} onChange={(e) => set('age', e.target.value)} placeholder="مثال: 4 سنوات" /></label>
            </>) : <p className="text-sm text-ink-soft">استرجع طلباتك السابقة برقم واتساب المسجل.</p>}
            <label className="block text-sm">رقم واتساب<input className="field mt-1" dir="ltr" inputMode="tel" value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="+249…" /></label>
            {mode === 'retrieve' && <button className="btn-pen w-full" onClick={retrieve}>استرجاع ملفي</button>}
            {msg && <p className="text-sm text-pen">{msg}</p>}
          </>)}
          {step === 1 && (<>
            <label className="block text-sm">الشكوى<textarea className="field mt-1 h-28 py-2" value={form.complaint} onChange={(e) => set('complaint', e.target.value)} placeholder="مكان المشكلة، متى بدأت، الحكة أو الألم، أي علاج استُعمل…" /></label>
            <label className="block text-sm">صور الحالة والتحاليل<input type="file" accept="image/*" multiple className="mt-1 block w-full text-sm" onChange={(e) => readFiles(e.target.files, setPhotos)} /></label>
            <div className="flex flex-wrap gap-2">{photos.map((p) => <img key={p.name} src={p.url} alt={p.name} className="h-20 w-20 rounded-2xl object-cover ring-1 ring-rule" />)}</div>
          </>)}
          {step === 2 && (<>
            <label className="block text-sm">اليوم<input type="date" min={today} className="field mt-1" value={form.date} onChange={(e) => set('date', e.target.value)} /></label>
            <div className="flex flex-wrap gap-2">
              {SLOTS.map((s) => <button key={s} onClick={() => pickSlot(s)} className={`rounded-2xl px-4 py-2 font-semibold tabular-nums ${form.time === s ? 'bg-pen text-white' : 'bg-pen-wash text-pen'}`}>{s}</button>)}
            </div>
            {form.time && <p className="text-sm text-pen">الموعد محجوز مؤقتاً لإتمام الدفع: <b className="tabular-nums">{holdLabel}</b></p>}
            <div className="flex gap-2">{['تواصل آمن داخل التطبيق', 'Google Meet', 'واتساب', 'تلغرام'].map((c) => <button key={c} onClick={() => set('call', c)} className={`flex-1 rounded-2xl py-2 font-semibold ${form.call === c ? 'bg-pen text-white' : 'bg-pen-wash text-pen'}`}>{c}</button>)}</div>
          </>)}
          {step === 3 && (<>
            <div className="flex gap-2">{['بنكك', 'PayPal'].map((p) => <button key={p} onClick={() => set('pay', p)} className={`flex-1 rounded-2xl py-2 font-semibold ${form.pay === p ? 'bg-pen text-white' : 'bg-pen-wash text-pen'}`}>{p}</button>)}</div>
            <p className="text-sm text-ink-soft">ادفع عبر {form.pay} ثم ارفع صورة الإيصال. الموعد محجوز: <b className="tabular-nums text-pen">{holdLabel}</b></p>
            <input type="file" accept="image/*" className="block w-full text-sm" onChange={(e) => readFiles(e.target.files, (fn) => setReceipt(fn([])[0] || null))} />
            {receipt && <img src={receipt.url} alt="إيصال الدفع" className="h-32 rounded-2xl object-cover ring-1 ring-rule" />}
          </>)}
          <div className="flex gap-2">
            {step > 0 && <button className="btn-ghost flex-1" onClick={() => setStep(step - 1)}>رجوع</button>}
            {step < 3
              ? <button className="btn-pen flex-1" disabled={!canNext} onClick={() => setStep(step + 1)}>التالي</button>
              : <button className="btn-pen flex-1" disabled={!canNext} onClick={submit}>تم الدفع — إرسال الإيصال</button>}
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="card p-6 text-center space-y-2">
          <h2 className="text-xl font-bold text-pen">طلبك بانتظار التأكيد ✅</h2>
          <p className="text-sm text-ink-soft">يراجع الاستقبال الدفع ويرسل التأكيد عبر واتساب. موعدك {form.date} الساعة {form.time} عبر {form.call}.</p>
        </section>
      )}

      <section className="card p-5 space-y-2">
        <h2 className="font-bold text-pen">تواصل آمن من غير رقم موبايل</h2>
        <p className="text-sm text-ink-soft">بعد تأكيد الحجز، العيادة تبعت لك رابط دعوة أو QR. تطلب التواصل، وبعد موافقة العيادة تفتح محادثة داخل التطبيق: رسائل وصور وفويس يتحول لنص، من غير ما تعرف رقم الطبيب ومن غير ما حد يكلّمك قبل الموافقة.</p>
      </section>

      <section className="card p-5 space-y-3">
        <h2 className="font-bold text-pen">سياسة المتابعة</h2>
        <p className="text-sm text-ink-soft">متابعة مجانية لمدة أسبوعين بعد الاستشارة، ثم بنصف القيمة لشهر إضافي. الحالات العاجلة: توجّه لأقرب طوارئ ولا تنتظر البوابة.</p>
        <h2 className="font-bold text-pen">طلباتي والوصفات والتقارير</h2>
        {mine.length ? mine.map((r) => (
          <div key={r.id} className="rounded-2xl bg-pen-wash/60 p-3 text-sm">
            <b>{r.name || 'طلب'}</b> · {r.date} {r.time} · {r.call} · <span className="text-pen font-semibold">{r.status}</span>
            <div className="text-ink-soft mt-1">{r.complaint}</div>
            <div className="text-ink-faint text-xs mt-1">الوصفات والتقارير ستظهر هنا بعد الزيارة.</div>
          </div>
        )) : <p className="text-sm text-ink-soft">لا طلبات بعد. الوصفات والتقارير المرتبطة بملفك ستظهر هنا بعد الزيارة.</p>}
      </section>
    </main>
  );
}
