// Food ladders (سلالم الطعام): stepwise reintroduction for children
// with cow's-milk / egg allergy, inspired by clinic EMR ladder modules.
// Steps are starting templates only — the treating clinician confirms
// suitability, amounts and pace for each child. A reaction always
// means stop, treat per the child's allergy plan, and step back.
export const LADDER_PROTOCOLS = [
  {
    id: 'milk',
    name: "Cow's milk ladder",
    nameAr: 'سلم الحليب',
    steps: [
      'Baked milk in biscuit/cake (small amount)',
      'Baked milk, larger portion (muffin/pancake)',
      'Cooked cheese on pizza / baked cheese',
      'Yoghurt, small spoonfuls increasing',
      'Fresh cheese / labneh',
      'Pasteurised milk, small sips increasing to a cup',
    ],
  },
  {
    id: 'egg',
    name: 'Egg ladder',
    nameAr: 'سلم البيض',
    steps: [
      'Baked egg in cake/biscuit (small amount)',
      'Baked egg, larger portion (muffin)',
      'Well-cooked egg in pancake/omelette strips',
      'Hard-boiled egg, small pieces increasing',
      'Scrambled / lightly cooked egg',
      'Whole egg in normal meals',
    ],
  },
];

export const READINESS = [
  'Consent discussed with parent/guardian',
  'Child well today (no fever, wheeze or flare)',
  'Allergy action plan + antihistamine available',
  'Parent knows stop-and-call signs',
  'First dose observed / agreed setting',
];

export function newLadder(patientId, protocolId) {
  const protocol = LADDER_PROTOCOLS.find((p) => p.id === protocolId) || LADDER_PROTOCOLS[0];
  return {
    patientId,
    protocolId: protocol.id,
    startedAt: new Date().toISOString().slice(0, 10),
    readiness: READINESS.map(() => false),
    currentStep: 0,
    status: 'active',
    log: [],
  };
}

// Record an outcome for the current step. Tolerated advances (or
// completes); a reaction steps back one rung and pauses.
export function applyOutcome(ladder, outcome, note = '') {
  const protocol = LADDER_PROTOCOLS.find((p) => p.id === ladder.protocolId);
  const entry = {
    at: new Date().toISOString().slice(0, 10),
    step: ladder.currentStep,
    outcome,
    note,
  };
  const log = [...(ladder.log || []), entry];
  if (outcome === 'reaction') {
    return { ...ladder, log, status: 'paused', currentStep: Math.max(0, ladder.currentStep - 1) };
  }
  if (ladder.currentStep >= protocol.steps.length - 1) {
    return { ...ladder, log, status: 'completed' };
  }
  return { ...ladder, log, status: 'active', currentStep: ladder.currentStep + 1 };
}

export function parentInstructions(ladder, childName) {
  const protocol = LADDER_PROTOCOLS.find((p) => p.id === ladder.protocolId);
  const lines = [
    `خطة سلم الطعام — ${childName}`,
    protocol.nameAr,
    `الخطوة الحالية ${ladder.currentStep + 1} من ${protocol.steps.length}: ${protocol.steps[ladder.currentStep]}`,
    'قدّموا الكمية المتفق عليها فقط، وراقبوا الطفل ساعتين.',
    'إذا ظهر طفح أو تورم أو قيء أو صعوبة تنفس: أوقفوا الطعام واتبعوا خطة الحساسية واتصلوا بالعيادة فوراً.',
    'سجّلوا التاريخ والكمية وأي أعراض، وأحضروا السجل في الزيارة القادمة.',
  ];
  return lines.join('\n');
}
