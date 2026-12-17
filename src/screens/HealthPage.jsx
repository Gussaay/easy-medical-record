import { useEffect, useMemo, useRef, useState } from 'react';
import { scheduleFor, labFlag, courseDay } from '../lib/health.js';
// Child health records: Egyptian schedule, medicine courses, labs vs
// printed range, photo capture with confirmation. Records stay on device.
export default function HealthPage({ kids, ar=true, storageKey='healthRecords.v1', scanHref=null }) {
  const [kidId,setKidId]=useState(kids[0]?.id||'');
  const kid=kids.find(k=>k.id===kidId)||kids[0];
  const [all,setAll]=useState(()=>{try{return JSON.parse(localStorage.getItem(storageKey))||{}}catch{return{}}});
  const rec=all[kid?.id]||{given:{},meds:[],labs:[],docs:[]};
  const save=(patch)=>{const next={...all,[kid.id]:{...rec,...patch}};setAll(next);try{localStorage.setItem(storageKey,JSON.stringify(next))}catch{}};
  const [filter,setFilter]=useState('all');
  const [med,setMed]=useState({name:'',dose:'',perDay:3,days:5,start:new Date().toISOString().slice(0,10)});
  const [lab,setLab]=useState({name:'',value:'',unit:'',lo:'',hi:'',date:new Date().toISOString().slice(0,10)});
  const [photo,setPhoto]=useState(null); const [confirm,setConfirm]=useState('');
  const fileRef=useRef(null);
  const sched=useMemo(()=>scheduleFor(kid?.dob,rec.given),[kid,rec.given]);
  if(!kid) return <div className="p-5">أضف طفلاً أولاً / Add a child first.</div>;
  const L=(a,e)=>ar?a:e;
  return <div className="mx-auto max-w-4xl space-y-5 p-4">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="text-2xl font-black flex-1">🩺 {L('سجل صحة الطفل','Child health record')}</h2>
      {kids.map(k=><button key={k.id} onClick={()=>setKidId(k.id)} className={`rounded-full px-4 py-2 font-bold ${k.id===kid.id?'bg-teal-600 text-white':'bg-white border'}`}>{k.name?.[0]||'؟'} {k.name}</button>)}
    </div>
    <p className="rounded-2xl bg-teal-50 p-3 text-sm">🔒 {L('السجلات على هذا الجهاز. هذا سجل وليس نصيحة طبية — راجع البطاقة الورقية والطبيب.','Records stay on this device. A record, not medical advice — check the paper card and your doctor.')}</p>
    {sched.overdue>0&&<p role="alert" className="rounded-2xl bg-amber-100 p-3 font-bold">⚠️ {sched.overdue} {L('جرعة إلزامية فات موعدها ولم تُسجل','required doses due and not recorded')}</p>}
    <section className="rounded-3xl bg-white p-4 shadow">
      <div className="flex flex-wrap items-center gap-2"><h3 className="font-black flex-1">💉 {L('جدول التطعيم المصري','Egyptian vaccine schedule')}</h3>
      <span className="font-bold text-teal-700">{sched.done}/{sched.total} {L('إلزامية','required')}</span>
      {['all','req','opt'].map(f=><button key={f} onClick={()=>setFilter(f)} className={`rounded-full px-3 py-1 text-sm font-bold ${filter===f?'bg-teal-600 text-white':'bg-slate-100'}`}>{f==='all'?L('الكل','All'):f==='req'?L('إلزامي','Required'):L('اختياري','Optional')}</button>)}</div>
      <div className="mt-2 h-3 rounded-full bg-slate-100"><div className="h-3 rounded-full bg-teal-500" style={{width:(sched.total?sched.done/sched.total*100:0)+'%'}}/></div>
      {sched.next&&<p className="mt-2 text-sm">{L('الزيارة التالية','Next visit')}: <b>{sched.next.months} {L('شهر','months')}</b> · {sched.next.due}</p>}
      <div className="mt-3 space-y-3">{sched.visits.map(v=><div key={v.months} className="rounded-2xl border p-3">
        <b>{v.months===0?L('عند الولادة','At birth'):v.months+' '+L('شهر','months')}</b> <span className="text-sm text-slate-500">{v.due}</span>
        <div className="mt-2 flex flex-wrap gap-2">{v.items.filter(i=>filter==='all'||(filter==='req')===i.req).map(i=>
          <button key={i.id} onClick={()=>save({given:{...rec.given,[i.id]:!rec.given[i.id]}})}
            className={`rounded-2xl px-3 py-2 text-start text-sm font-semibold ${i.done?'bg-teal-600 text-white':i.req?'bg-teal-50 border border-teal-200':'border border-dashed border-slate-300 bg-white'} ${i.overdue?'ring-2 ring-amber-400':''}`}>
            {i.done?'✓ ':''}{ar?i.name[1]:i.name[0]}<span className="block text-xs opacity-70">{ar?i.name[0]:i.name[1]} · {i.req?L('إلزامي','required'):L('اختياري','optional')}</span>
          </button>)}</div></div>)}</div>
    </section>
    <section className="rounded-3xl bg-white p-4 shadow"><h3 className="font-black">💊 {L('كورسات الأدوية','Medicine courses')}</h3>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-5">
        <input className="border rounded-xl p-2" placeholder={L('الدواء','Medicine')} value={med.name} onChange={e=>setMed({...med,name:e.target.value})}/>
        <input className="border rounded-xl p-2" placeholder={L('الجرعة','Dose')} value={med.dose} onChange={e=>setMed({...med,dose:e.target.value})}/>
        <input type="number" min="1" className="border rounded-xl p-2" aria-label="per day" value={med.perDay} onChange={e=>setMed({...med,perDay:+e.target.value})}/>
        <input type="number" min="1" className="border rounded-xl p-2" aria-label="days" value={med.days} onChange={e=>setMed({...med,days:+e.target.value})}/>
        <input type="date" className="border rounded-xl p-2" value={med.start} onChange={e=>setMed({...med,start:e.target.value})}/>
      </div>
      <button className="mt-2 rounded-xl bg-teal-600 px-4 py-2 font-bold text-white" disabled={!med.name} onClick={()=>{save({meds:[{...med,id:Date.now(),ticks:{},confirmed:!!med.dose},...rec.meds]});setMed({...med,name:'',dose:''})}}>+ {L('أضف كورس','Add course')}</button>
      {rec.meds.map(m=>{const c=courseDay(m.start,m.days);return <div key={m.id} className={`mt-3 rounded-2xl border p-3 ${c.finished?'opacity-60':''}`}>
        <b>{m.name}</b> {m.dose||<span className="text-amber-600 font-bold">⚠️ {L('جرعة غير مؤكدة — راجع','dose not confirmed — check')}</span>}
        <span className="block text-sm">{c.finished?L('انتهى','Finished'):L(`اليوم ${c.day} من ${m.days}`,`Day ${c.day} of ${m.days}`)} · {m.perDay}×/{L('يوم','day')}</span>
        <div className="mt-1 flex gap-1">{Array.from({length:m.perDay},(_,i)=>{const k=new Date().toISOString().slice(0,10)+':'+i;return <button key={i} aria-label={'dose '+(i+1)} onClick={()=>save({meds:rec.meds.map(x=>x.id===m.id?{...x,ticks:{...x.ticks,[k]:!x.ticks?.[k]}}:x)})} className={`h-9 w-9 rounded-lg border font-bold ${m.ticks?.[k]?'bg-teal-600 text-white':''}`}>{m.ticks?.[k]?'✓':i+1}</button>})}</div>
      </div>})}
    </section>
    <section className="rounded-3xl bg-white p-4 shadow"><h3 className="font-black">🧪 {L('التحاليل — بالمدى المطبوع في التقرير','Labs — against the printed range')}</h3>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-6">
        {[['name',L('التحليل','Test')],['value',L('القيمة','Value')],['unit',L('الوحدة','Unit')],['lo',L('من','Low')],['hi',L('إلى','High')]].map(([k,p])=><input key={k} className="border rounded-xl p-2" placeholder={p} value={lab[k]} onChange={e=>setLab({...lab,[k]:e.target.value})}/>)}
        <input type="date" className="border rounded-xl p-2" value={lab.date} onChange={e=>setLab({...lab,date:e.target.value})}/>
      </div>
      <button className="mt-2 rounded-xl bg-teal-600 px-4 py-2 font-bold text-white" disabled={!lab.name} onClick={()=>{save({labs:[{...lab,id:Date.now()},...rec.labs]});setLab({...lab,name:'',value:''})}}>+ {L('أضف نتيجة','Add result')}</button>
      {rec.labs.map(x=>{const f=labFlag(x.value,x.lo,x.hi);return <div key={x.id} className="mt-2 flex flex-wrap gap-2 rounded-2xl border p-3"><b>{x.name}</b><span>{x.value} {x.unit}</span><span className="text-sm text-slate-500">{x.lo}–{x.hi} · {x.date}</span>
        <span className={`rounded-full px-2 text-sm font-bold ${f==='normal'?'bg-teal-100':f==='unconfirmed'?'bg-amber-100':'bg-red-100'}`}>{f==='unconfirmed'?L('غير مؤكد — راجع','not confirmed — check'):f}</span></div>})}
    </section>
    <section className="rounded-3xl bg-white p-4 shadow"><h3 className="font-black">📷 {L('تصوير روشتة أو تحليل','Photograph a prescription or lab')}</h3>
      <p className="text-sm text-slate-600">{L('الصورة تبقى جنب البيانات، ولا يُحفظ شيء قبل مراجعتك وتأكيدك.','The photo stays beside the data; nothing is saved before you review and confirm.')} {scanHref&&<a className="font-bold text-teal-700 underline" href={scanHref}>{L('مسح OCR كامل','Full OCR scan')}</a>}</p>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{const f=e.target.files[0];if(f){const r=new FileReader();r.onload=()=>setPhoto(r.result);r.readAsDataURL(f)}}}/>
      <button className="mt-2 rounded-xl bg-teal-600 px-4 py-2 font-bold text-white" onClick={()=>fileRef.current.click()}>📷 {L('صوّر','Take photo')}</button>
      {photo&&<div className="mt-3 space-y-2"><img src={photo} alt="" className="max-h-72 rounded-2xl object-contain"/>
        <input className="w-full border rounded-xl p-2" placeholder={L('اكتب ما قرأته وراجعه — الفارغ = غير مؤكد','Type what you read and check it — empty = not confirmed')} value={confirm} onChange={e=>setConfirm(e.target.value)}/>
        <button className="rounded-xl bg-teal-600 px-4 py-2 font-bold text-white" onClick={()=>{save({docs:[{id:Date.now(),photo,text:confirm,confirmed:!!confirm},...rec.docs]});setPhoto(null);setConfirm('')}}>{L('راجعت — احفظ','Reviewed — save')}</button></div>}
      {rec.docs.map(d=><div key={d.id} className="mt-3 flex gap-3 rounded-2xl border p-3"><img src={d.photo} alt="" className="h-20 w-20 rounded-xl object-cover"/><div>{d.text||<span className="font-bold text-amber-600">⚠️ {L('غير مؤكد — راجع الصورة','not confirmed — check photo')}</span>}</div></div>)}
    </section>
  </div>;
}
