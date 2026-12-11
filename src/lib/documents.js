// Parent/school documents generated from the chart: absence excuse,
// visit summary for parents, and age-based screening due list.
import { ageInMonths } from './growth.js';

export function schoolExcuse(patient, { days = 1, reason = 'illness', from = new Date() } = {}) {
  const start = from.toISOString().slice(0, 10);
  const end = new Date(from.getTime() + (Math.max(1, days) - 1) * 86400000).toISOString().slice(0, 10);
  return [
    'إفادة غياب — عيادة الأطفال',
    `نشهد بأن الطفل/ة ${patient.name} (ملف ${patient.mrn}) قد راجع العيادة بتاريخ ${start}`,
    `ويحتاج راحة منزلية لمدة ${days} يوم/أيام (من ${start} إلى ${end}) بسبب ${reason}.`,
    'يرجى قبول غيابه عن المدرسة/الحضانة خلال هذه الفترة.',
    'التوقيع: __________________',
  ].join('\n');
}

export function visitSummary(patient, state) {
  const encounters = (state.encounters || []).filter((e) => e.patientId === patient.id)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const last = encounters[0];
  const conditions = (state.conditions || []).filter((c) => c.patientId === patient.id && c.status === 'active')
    .map((c) => c.label || c.code);
  const meds = (state.orders || []).filter((o) => o.patientId === patient.id && o.kind === 'drug' && o.status === 'active')
    .map((o) => o.name || o.drug || o.label).filter(Boolean);
  return [
    `ملخص زيارة — ${patient.name}`,
    last ? `آخر زيارة: ${last.date}` : 'لا توجد زيارات مسجلة بعد',
    conditions.length ? `التشخيصات النشطة: ${conditions.join('، ')}` : 'لا تشخيصات نشطة مسجلة',
    meds.length ? `الأدوية الحالية: ${meds.join('، ')}` : 'لا أدوية نشطة مسجلة',
    (patient.allergies || []).length ? `الحساسيات: ${patient.allergies.join('، ')}` : 'لا حساسيات معروفة',
    'عند ظهور علامات خطر (صعوبة تنفس، خمول، جفاف، حرارة لا تستجيب) تواصلوا مع العيادة فوراً.',
  ].join('\n');
}

export const SCREENINGS = [
  { id: 'hearing', label: 'Newborn hearing screen', byMonths: 1 },
  { id: 'anemia', label: 'Anaemia / haemoglobin check', byMonths: 12 },
  { id: 'dental', label: 'First dental visit', byMonths: 12 },
  { id: 'mchat18', label: 'Autism screen (M-CHAT-R)', byMonths: 18 },
  { id: 'mchat24', label: 'Autism screen repeat (M-CHAT-R)', byMonths: 24 },
  { id: 'vision', label: 'Vision screening', byMonths: 48 },
  { id: 'bp', label: 'Blood pressure (annual from 3y)', byMonths: 36 },
];

export function screeningsDue(patient, at = new Date()) {
  const months = ageInMonths(patient.dob, at);
  return SCREENINGS.map((s) => ({
    ...s,
    status: months >= s.byMonths ? 'due' : months >= s.byMonths - 2 ? 'soon' : 'upcoming',
  }));
}
