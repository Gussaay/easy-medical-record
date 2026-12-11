// Well-child helpers: developmental milestones by age band, growth
// faltering detection from weight-for-age z-scores, allergy/asthma
// action-plan text for parents, and a printable vaccine certificate.
import { ageInMonths, weightForAgeZAt } from './growth.js';
import { SCHEDULE, NAMES, dosesGiven } from './immunization.js';

export const MILESTONES = [
  { byMonths: 2, items: ['Smiles socially', 'Coos', 'Lifts head briefly'] },
  { byMonths: 4, items: ['Laughs', 'Holds head steady', 'Reaches for toys'] },
  { byMonths: 6, items: ['Sits with support', 'Babbles', 'Rolls both ways'] },
  { byMonths: 9, items: ['Sits alone', 'Crawls', 'Pincer grasp begins'] },
  { byMonths: 12, items: ['First words', 'Stands/walks with support', 'Waves bye-bye'] },
  { byMonths: 18, items: ['Walks alone', 'Several words', 'Stacks 2 blocks'] },
  { byMonths: 24, items: ['Two-word phrases', 'Runs', 'Kicks a ball'] },
  { byMonths: 36, items: ['Short sentences', 'Pedals tricycle', 'Copies a circle'] },
  { byMonths: 48, items: ['Tells stories', 'Hops on one foot', 'Draws a person'] },
  { byMonths: 60, items: ['Counts to 10', 'Skips', 'Writes some letters'] },
];

export function milestonesForAge(dob, at = new Date()) {
  const months = ageInMonths(dob, at);
  const due = MILESTONES.filter((m) => months >= m.byMonths - 1);
  const next = MILESTONES.find((m) => months < m.byMonths - 1);
  return { months, due, next };
}

// Growth faltering: weight-for-age z drops by >= 0.67 (crossing a
// centile band) between the last two points, or latest z < -2.
export function growthFaltering(patient) {
  const points = [...(patient.growth || [])]
    .filter((g) => g.weight)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!points.length) return null;
  const zs = points.map((g) => weightForAgeZAt(g.weight, patient.sex, patient.dob, new Date(g.date)));
  const latest = zs[zs.length - 1];
  const previous = zs.length > 1 ? zs[zs.length - 2] : null;
  if (latest < -2) return { level: 'underweight', latest, previous };
  if (previous !== null && previous - latest >= 0.67) return { level: 'faltering', latest, previous };
  return null;
}

export function allergyActionPlan(patient) {
  const allergies = (patient.allergies || []).join('، ') || '—';
  return [
    `خطة التعامل مع الحساسية — ${patient.name}`,
    `المسببات المعروفة: ${allergies}`,
    'أعراض خفيفة (طفح، حكة، عطس): أعطوا مضاد الهيستامين الموصوف وراقبوا ساعتين.',
    'أعراض خطيرة (تورم الشفاه/اللسان، صعوبة تنفس، قيء متكرر، خمول): استخدموا قلم الأدرينالين إن وُصف واتصلوا بالإسعاف فوراً.',
    'احملوا هذه الخطة دائماً وأبلغوا المدرسة/الحضانة.',
  ].join('\n');
}

export function vaccineCertificate(patient, encounters = []) {
  const given = dosesGiven(patient, encounters);
  const rows = SCHEDULE.map((s) => ({
    vaccine: NAMES[s.vaccine] || s.vaccine,
    dose: s.dose,
    dueWeeks: s.weeks,
    given: (given[s.vaccine] || 0) >= s.dose,
  }));
  return { child: patient.name, dob: patient.dob, mrn: patient.mrn, rows };
}
