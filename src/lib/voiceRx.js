// Voice-to-prescription drafting (Maadak-style): dictated lines in
// Arabic dialect or English become a structured draft the clinician
// edits and confirms. Weight-based dose suggestions for common
// paediatric drugs; the clinician always confirms before signing.
export const DOSE_RULES = [
  { match: /paracetamol|acetaminophen|باراسيتامول|سيتال/i, name: 'Paracetamol', mgPerKg: 15, freq: 'every 6 hours as needed', maxNote: 'max 60 mg/kg/day' },
  { match: /ibuprofen|ايبوبروفين|بروفين/i, name: 'Ibuprofen', mgPerKg: 10, freq: 'every 8 hours with food', maxNote: 'avoid if dehydrated; >6 months' },
  { match: /amoxicillin|اموكسيسيلين|أموكسيسيلين/i, name: 'Amoxicillin', mgPerKg: 25, freq: 'every 12 hours', maxNote: '50 mg/kg/day standard; confirm indication' },
  { match: /cetirizine|سيتريزين/i, name: 'Cetirizine', mgPerKg: 0.25, freq: 'once daily at night', maxNote: 'check age band' },
  { match: /ors|محلول الجفاف|أملاح/i, name: 'ORS', mgPerKg: null, freq: 'small frequent sips after each loose stool', maxNote: '' },
  { match: /zinc|زنك/i, name: 'Zinc', mgPerKg: null, freq: 'once daily for 10–14 days', maxNote: '10 mg if <6 months, 20 mg if older' },
];

export function draftPrescription(text, weightKg) {
  const lines = String(text || '')
    .split(/[\n.؛;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line) => {
    const rule = DOSE_RULES.find((r) => r.match.test(line));
    if (!rule) return { dictated: line, drug: null, suggestion: 'Not recognised — type the order manually.' };
    const dose = rule.mgPerKg && weightKg
      ? `${Math.round(rule.mgPerKg * weightKg)} mg (${rule.mgPerKg} mg/kg × ${weightKg} kg)`
      : 'dose by weight — enter weight';
    return {
      dictated: line,
      drug: rule.name,
      suggestion: `${rule.name} ${dose}, ${rule.freq}${rule.maxNote ? ` · ${rule.maxNote}` : ''}`,
    };
  });
}

export function prescriptionText(drafts, patientName) {
  const body = drafts.map((d, i) => `${i + 1}. ${d.suggestion}`).join('\n');
  return `روشتة · Prescription — ${patientName || ''}\n${body}\n\nيرجى مراجعة الجرعة مع الطبيب قبل الصرف.`;
}
