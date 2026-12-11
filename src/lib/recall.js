// Recall worklist: who needs a parent message today — overdue
// vaccines, chronic conditions without a recent visit, paused food
// ladders, and tomorrow's appointments. Pure functions over state.
import { immunizationStatus, NAMES } from './immunization.js';

const DAY = 86400000;

export function recallList(state, now = Date.now()) {
  const items = [];
  const byId = Object.fromEntries((state.patients || []).map((p) => [p.id, p]));

  for (const p of state.patients || []) {
    const overdue = immunizationStatus(p, state.encounters || [], now)
      .filter((s) => s.status === 'overdue');
    if (overdue.length) {
      items.push({
        id: `vaccine-${p.id}`, kind: 'vaccine', patient: p,
        title: `Overdue vaccine: ${overdue.map((s) => NAMES[s.vaccine] || s.vaccine).join(', ')}`,
        message: `مرحباً، تذكير من العيادة: ${p.name} لديه تطعيم مستحق (${overdue.map((s) => NAMES[s.vaccine] || s.vaccine).join('، ')}). يرجى حجز موعد قريباً.`,
      });
    }
  }

  const chronic = (state.conditions || []).filter((c) => c.status === 'active');
  for (const c of chronic) {
    const p = byId[c.patientId];
    if (!p) continue;
    const last = (state.encounters || []).filter((e) => e.patientId === p.id)
      .map((e) => Date.parse(e.date)).filter(Number.isFinite).sort((a, b) => b - a)[0];
    if (!last || now - last > 90 * DAY) {
      items.push({
        id: `chronic-${c.id}`, kind: 'followup', patient: p,
        title: `Follow-up due: ${c.label || c.code}`,
        message: `مرحباً، تذكير من العيادة بموعد متابعة ${p.name} (${c.label || c.code}). يرجى التواصل لحجز موعد.`,
      });
    }
  }

  for (const ladder of state.foodLadders || []) {
    if (ladder.status !== 'paused') continue;
    const p = byId[ladder.patientId];
    if (!p) continue;
    items.push({
      id: `ladder-${ladder.id}`, kind: 'ladder', patient: p,
      title: 'Food ladder paused after reaction — review',
      message: `مرحباً، نود مراجعة خطة سلم الطعام الخاصة بـ${p.name} بعد التفاعل الأخير. يرجى حجز موعد مراجعة.`,
    });
  }

  for (const appt of state.appointments || []) {
    const at = Number(appt.at);
    if (at > now && at < now + DAY) {
      const p = byId[appt.patientId];
      if (!p) continue;
      items.push({
        id: `appt-${appt.id}`, kind: 'appointment', patient: p,
        title: 'Appointment tomorrow',
        message: `مرحباً، تذكير بموعد ${p.name} غداً في العيادة. يرجى التأكيد أو إعادة الجدولة.`,
      });
    }
  }

  return items;
}

export function whatsappLink(patient, message) {
  const phone = String(patient?.phone || '').replace(/[^\d]/g, '');
  const text = encodeURIComponent(message);
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
