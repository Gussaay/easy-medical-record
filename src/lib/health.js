// Egyptian compulsory schedule (verify against paper card) + optional.
export const VISITS=[
 {months:0,req:[['BCG','الدرن'],['Hepatitis B','التهاب كبدي ب'],['Polio (OPV)','شلل أطفال فموي']],opt:[]},
 {months:2,req:[['Pentavalent','الخماسي'],['Polio (OPV)','شلل أطفال فموي'],['Polio (IPV)','شلل أطفال حقن']],opt:[['PCV','المكورات الرئوية'],['Rotavirus','الروتا']]},
 {months:4,req:[['Pentavalent','الخماسي'],['Polio (OPV)','شلل أطفال فموي'],['Polio (IPV)','شلل أطفال حقن']],opt:[['PCV','المكورات الرئوية'],['Rotavirus','الروتا']]},
 {months:6,req:[['Pentavalent','الخماسي'],['Polio (OPV)','شلل أطفال فموي']],opt:[['PCV','المكورات الرئوية'],['Influenza','الإنفلونزا']]},
 {months:9,req:[['Polio (OPV)','شلل أطفال فموي'],['Vitamin A','فيتامين أ']],opt:[['Meningococcal','الحمى الشوكية']]},
 {months:12,req:[['MMR','الحصبة والنكاف والحصبة الألمانية'],['Polio (OPV)','شلل أطفال فموي']],opt:[['PCV booster','منشطة مكورات رئوية'],['Hepatitis A','التهاب كبدي أ'],['Varicella','الجديري المائي']]},
 {months:18,req:[['DPT booster','منشطة الثلاثي'],['MMR','الحصبة والنكاف والحصبة الألمانية'],['Polio (OPV)','شلل أطفال فموي'],['Vitamin A','فيتامين أ']],opt:[['Hepatitis A','التهاب كبدي أ'],['Varicella','الجديري المائي']]},
];
export const addMonths=(dob,m)=>{const d=new Date(dob+'T12:00:00');d.setMonth(d.getMonth()+m);return d.toISOString().slice(0,10)};
export function scheduleFor(dob,given={},today=new Date().toISOString().slice(0,10)){
 if(!dob)return{visits:[],done:0,total:0,overdue:0,next:null};
 const visits=VISITS.map(v=>{const due=addMonths(dob,v.months);const items=[...v.req.map(n=>({name:n,req:true})),...v.opt.map(n=>({name:n,req:false}))].map(it=>{const id=v.months+':'+it.name[0];return{...it,id,done:!!given[id],overdue:it.req&&!given[id]&&due<today}});return{months:v.months,due,items}});
 const req=visits.flatMap(v=>v.items.filter(i=>i.req));
 return{visits,done:req.filter(i=>i.done).length,total:req.length,overdue:req.filter(i=>i.overdue).length,next:visits.find(v=>v.items.some(i=>i.req&&!i.done))||null};
}
export const labFlag=(v,lo,hi)=>{const n=parseFloat(v);if(isNaN(n))return'unconfirmed';if(lo!==''&&n<parseFloat(lo))return'low';if(hi!==''&&n>parseFloat(hi))return'high';return'normal'};
export const courseDay=(start,days,today=new Date().toISOString().slice(0,10))=>{const d=Math.floor((new Date(today)-new Date(start))/864e5)+1;return{day:Math.min(Math.max(d,1),days),finished:d>days,notStarted:d<1}};
