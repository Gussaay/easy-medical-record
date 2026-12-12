// interactions.js: paediatric drug-interaction checks on plan text
// (ClinicoQ-inspired). Curated common pairs; severity critical/major/
// moderate. Decision support only — clinician confirms.
export const INTERACTIONS = [
  { a: ['ibuprofen', 'diclofenac', 'naproxen'], b: ['ibuprofen', 'diclofenac', 'naproxen', 'aspirin'], severity: 'major', text: 'Two NSAIDs together raise GI and renal risk. Use one.' },
  { a: ['paracetamol', 'acetaminophen'], b: ['paracetamol', 'acetaminophen'], severity: 'major', text: 'Duplicate paracetamol — check combination syrups for hidden paracetamol.' },
  { a: ['metronidazole'], b: ['warfarin'], severity: 'critical', text: 'Metronidazole potentiates warfarin — bleeding risk, check INR.' },
  { a: ['erythromycin', 'clarithromycin'], b: ['theophylline', 'aminophylline'], severity: 'major', text: 'Macrolide raises theophylline levels — toxicity risk.' },
  { a: ['erythromycin', 'clarithromycin', 'azithromycin'], b: ['domperidone', 'ondansetron'], severity: 'major', text: 'QT prolongation risk with macrolide + antiemetic.' },
  { a: ['cotrimoxazole', 'co-trimoxazole', 'septrin'], b: ['methotrexate'], severity: 'critical', text: 'Cotrimoxazole + methotrexate: severe myelosuppression risk.' },
  { a: ['valproate', 'valproic'], b: ['carbapenem', 'meropenem', 'imipenem'], severity: 'critical', text: 'Carbapenems crash valproate levels — seizure risk.' },
  { a: ['gentamicin', 'amikacin'], b: ['furosemide', 'vancomycin'], severity: 'major', text: 'Aminoglycoside + loop diuretic/vancomycin: oto/nephrotoxicity.' },
  { a: ['iron'], b: ['ciprofloxacin', 'levofloxacin', 'doxycycline'], severity: 'moderate', text: 'Iron chelates quinolones/tetracyclines — separate doses by 2 hours.' },
  { a: ['calcium'], b: ['ciprofloxacin', 'levofloxacin'], severity: 'moderate', text: 'Calcium reduces quinolone absorption — separate doses.' },
  { a: ['phenytoin'], b: ['isoniazid'], severity: 'major', text: 'Isoniazid raises phenytoin levels — monitor for toxicity.' },
  { a: ['digoxin'], b: ['erythromycin', 'clarithromycin', 'amiodarone'], severity: 'major', text: 'Raises digoxin levels — check level and ECG.' },
];

export function findInteractions(planText) {
  const text = (planText || '').toLowerCase();
  const out = [];
  for (const rule of INTERACTIONS) {
    const hitA = rule.a.find((d) => text.includes(d));
    if (!hitA) continue;
    // same-class duplicate rules need two distinct mentions
    const hitsB = rule.b.filter((d) => text.includes(d));
    const hitB = hitsB.find((d) => d !== hitA)
      || (text.split(hitA).length - 1 >= 2 ? hitA : null);
    if (hitB) out.push({ ...rule, pair: [hitA, hitB] });
  }
  return out;
}
