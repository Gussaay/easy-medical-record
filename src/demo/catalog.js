// catalog.js: the clinic's dictionaries. In OpenMRS these are concepts in the
// concept dictionary; here they are plain lists with the same codes, so the
// concept browser, the order basket and the lab can share them.
//
// DEMO CONTENT. Doses, reference ranges and programmes are examples for the
// demo and must be checked against the national formulary and the lab's own
// ranges before clinical use.

export const LOCATIONS = [
  { id: 'loc-opd', name: 'Pediatrics OPD', tags: ['login', 'visit', 'queue'] },
  { id: 'loc-er', name: 'Emergency room', tags: ['login', 'visit', 'queue'] },
  { id: 'loc-ward', name: 'Pediatric ward', tags: ['login', 'ward'] },
  { id: 'loc-nicu', name: 'Neonatal unit', tags: ['login', 'ward'] },
  { id: 'loc-lab', name: 'Laboratory', tags: ['login', 'lab'] },
  { id: 'loc-pharm', name: 'Pharmacy', tags: ['login', 'pharmacy'] },
];

export const VISIT_TYPES = [
  { id: 'opd', name: 'Outpatient' },
  { id: 'emergency', name: 'Emergency' },
  { id: 'inpatient', name: 'Inpatient' },
  { id: 'telemedicine', name: 'Telemedicine' },
];

export const SERVICES = [
  { id: 'triage', name: 'Triage', step: 'triage' },
  { id: 'consult', name: 'Clinician consultation', step: 'waiting' },
  { id: 'lab', name: 'Laboratory' },
  { id: 'pharmacy', name: 'Pharmacy' },
];

// Wards and their beds.
export const WARDS = [
  { id: 'w-ped', name: 'Pediatric ward', locationId: 'loc-ward', beds: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6'] },
  { id: 'w-nicu', name: 'Neonatal unit', locationId: 'loc-nicu', beds: ['N1', 'N2', 'N3', 'N4'] },
];

// Drugs: the formulary the order basket draws from.
export const DRUGS = [
  { id: 'amox-susp', name: 'Amoxicillin', form: 'Suspension 125 mg/5 mL', unit: 'mg', route: 'oral', mgPerKg: 40, dispense: 'bottle', atc: 'J01CA04', maxDosePerKg: 50, maxDayPerKg: 100 },
  { id: 'pcm-syr', name: 'Paracetamol', form: 'Syrup 120 mg/5 mL', unit: 'mg', route: 'oral', mgPerKg: 15, dispense: 'bottle', atc: 'N02BE01', maxDosePerKg: 15, maxDayPerKg: 60 },
  { id: 'ibu-susp', name: 'Ibuprofen', form: 'Suspension 100 mg/5 mL', unit: 'mg', route: 'oral', mgPerKg: 10, dispense: 'bottle', atc: 'M01AE01', maxDosePerKg: 10, maxDayPerKg: 40 },
  { id: 'ors', name: 'Oral rehydration salts', form: 'Sachet, low osmolarity', unit: 'sachet', route: 'oral', dispense: 'sachet', atc: 'A07CA' },
  { id: 'zinc', name: 'Zinc sulfate', form: 'Dispersible tablet 20 mg', unit: 'mg', route: 'oral', dispense: 'tablet', atc: 'A12CB01' },
  { id: 'salb-inh', name: 'Salbutamol', form: 'Inhaler 100 mcg/puff', unit: 'puff', route: 'inhaled', dispense: 'inhaler', atc: 'R03AC02' },
  { id: 'al', name: 'Artemether-lumefantrine', form: 'Dispersible tablet 20/120 mg', unit: 'tablet', route: 'oral', dispense: 'tablet', atc: 'P01BF01' },
  { id: 'ctx', name: 'Cotrimoxazole', form: 'Suspension 240 mg/5 mL', unit: 'mg', route: 'oral', dispense: 'bottle', atc: 'J01EE01' },
  { id: 'ceftri', name: 'Ceftriaxone', form: 'Injection 1 g vial', unit: 'mg', route: 'IV', mgPerKg: 80, dispense: 'vial', atc: 'J01DD04', maxDosePerKg: 100, maxDayPerKg: 100, maxDoseMg: 2000 },
  { id: 'amp', name: 'Ampicillin', form: 'Injection 500 mg vial', unit: 'mg', route: 'IV', mgPerKg: 50, dispense: 'vial', atc: 'J01CA01', maxDosePerKg: 100, maxDayPerKg: 300 },
  { id: 'genta', name: 'Gentamicin', form: 'Injection 80 mg/2 mL', unit: 'mg', route: 'IV', mgPerKg: 7.5, dispense: 'ampoule', atc: 'J01GB03', maxDosePerKg: 7.5, maxDayPerKg: 7.5 },
  { id: 'rutf', name: 'RUTF', form: 'Sachet 92 g (500 kcal)', unit: 'sachet', route: 'oral', dispense: 'sachet', atc: '' },
  { id: 'f75', name: 'F-75 therapeutic milk', form: 'Sachet 102.5 g', unit: 'mL', route: 'oral', dispense: 'sachet', atc: '' },
  { id: 'vita', name: 'Vitamin A', form: 'Capsule 100,000 IU', unit: 'IU', route: 'oral', dispense: 'capsule', atc: 'A11CA01' },
  { id: 'iron', name: 'Ferrous sulfate', form: 'Syrup 30 mg/5 mL', unit: 'mg', route: 'oral', mgPerKg: 3, dispense: 'bottle', atc: 'B03AA07', maxDosePerKg: 3, maxDayPerKg: 6 },
  { id: 'folic', name: 'Folic acid', form: 'Tablet 5 mg', unit: 'mg', route: 'oral', dispense: 'tablet', atc: 'B03BB01' },
  { id: 'hydroxyurea', name: 'Hydroxyurea', form: 'Capsule 500 mg', unit: 'mg', route: 'oral', mgPerKg: 20, dispense: 'capsule', atc: 'L01XX05', maxDosePerKg: 20, maxDayPerKg: 35 },
  { id: 'pred', name: 'Prednisolone', form: 'Tablet 5 mg', unit: 'mg', route: 'oral', mgPerKg: 1, dispense: 'tablet', atc: 'H02AB06', maxDosePerKg: 2, maxDayPerKg: 2, maxDoseMg: 60 },
];

export const FREQUENCIES = [
  { id: 'od', name: 'Once daily', perDay: 1 },
  { id: 'bd', name: 'Twice daily', perDay: 2 },
  { id: 'tds', name: 'Three times daily', perDay: 3 },
  { id: 'qds', name: 'Four times daily', perDay: 4 },
  { id: 'q6h', name: 'Every 6 hours', perDay: 4 },
  { id: 'q8h', name: 'Every 8 hours', perDay: 3 },
  { id: 'prn', name: 'When needed', perDay: 0 },
  { id: 'stat', name: 'Once now', perDay: 0, once: true },
];

export const ROUTES = ['oral', 'IV', 'IM', 'inhaled', 'topical', 'rectal', 'NG tube'];

// Lab tests. A panel has several analytes; each analyte carries its unit and
// a reference range, or the answers it may take.
export const LAB_TESTS = [
  { id: 'cbc', name: 'Complete blood count', loinc: '58410-2', specimen: 'Blood (EDTA)', analytes: [
    { id: 'hb', name: 'Haemoglobin', unit: 'g/dL', range: [10.5, 14], loinc: '718-7' },
    { id: 'wbc', name: 'White cells', unit: '×10⁹/L', range: [5, 15], loinc: '6690-2' },
    { id: 'plt', name: 'Platelets', unit: '×10⁹/L', range: [150, 450], loinc: '777-3' },
  ] },
  { id: 'mrdt', name: 'Malaria rapid test', loinc: '70569-9', specimen: 'Blood (finger prick)', analytes: [
    { id: 'mrdt', name: 'Result', answers: ['Negative', 'P. falciparum', 'Non-falciparum', 'Mixed'], abnormal: ['P. falciparum', 'Non-falciparum', 'Mixed'] },
  ] },
  { id: 'bfilm', name: 'Blood film for malaria', loinc: '32700-7', specimen: 'Blood', analytes: [
    { id: 'para', name: 'Parasites per µL', unit: '/µL', range: [0, 0] },
  ] },
  { id: 'glu', name: 'Blood glucose', loinc: '2339-0', specimen: 'Blood (finger prick)', analytes: [
    { id: 'glu', name: 'Glucose', unit: 'mmol/L', range: [3.3, 7.8], critical: [2.5, 25] },
  ] },
  { id: 'crp', name: 'C-reactive protein', loinc: '1988-5', specimen: 'Serum', analytes: [
    { id: 'crp', name: 'CRP', unit: 'mg/L', range: [0, 10] },
  ] },
  { id: 'lytes', name: 'Electrolytes', loinc: '24326-1', specimen: 'Serum', analytes: [
    { id: 'na', name: 'Sodium', unit: 'mmol/L', range: [135, 145], critical: [120, 160] },
    { id: 'k', name: 'Potassium', unit: 'mmol/L', range: [3.5, 5.5], critical: [2.5, 6.5] },
  ] },
  { id: 'urine', name: 'Urine dipstick', loinc: '24357-6', specimen: 'Urine', analytes: [
    { id: 'leu', name: 'Leukocytes', answers: ['Negative', 'Trace', '+', '++', '+++'], abnormal: ['+', '++', '+++'] },
    { id: 'nit', name: 'Nitrite', answers: ['Negative', 'Positive'], abnormal: ['Positive'] },
  ] },
  { id: 'stool', name: 'Stool microscopy', loinc: '10704-5', specimen: 'Stool', analytes: [
    { id: 'ova', name: 'Ova and parasites', answers: ['None seen', 'Giardia', 'Entamoeba', 'Ascaris', 'Other'], abnormal: ['Giardia', 'Entamoeba', 'Ascaris', 'Other'] },
  ] },
  { id: 'hbs', name: 'Sickling test', loinc: '6863-5', specimen: 'Blood', analytes: [
    { id: 'sick', name: 'Result', answers: ['Negative', 'Positive'], abnormal: ['Positive'] },
  ] },
];

// Conditions the problem list offers first. ICD-10.
export const CONDITIONS = [
  { code: 'J45.9', name: 'Asthma' }, { code: 'D57.1', name: 'Sickle cell disease' }, { code: 'E44.0', name: 'Moderate acute malnutrition' },
  { code: 'E43', name: 'Severe acute malnutrition' }, { code: 'J18.9', name: 'Pneumonia' }, { code: 'R06.2', name: 'Recurrent wheeze' },
  { code: 'G40.9', name: 'Epilepsy' }, { code: 'Q21.0', name: 'Ventricular septal defect' }, { code: 'B20', name: 'HIV disease' },
  { code: 'A15.0', name: 'Pulmonary tuberculosis' }, { code: 'D50.9', name: 'Iron deficiency anaemia' }, { code: 'P59.9', name: 'Neonatal jaundice' },
  { code: 'L20.9', name: 'Atopic dermatitis' }, { code: 'E10.9', name: 'Type 1 diabetes' }, { code: 'N04.9', name: 'Nephrotic syndrome' },
  { code: 'G80.9', name: 'Cerebral palsy' }, { code: 'Q90.9', name: 'Down syndrome' }, { code: 'H66.9', name: 'Otitis media' },
];

export const ALLERGENS = {
  drug: ['Penicillin', 'Sulfa', 'NSAID', 'Cephalosporin', 'Aspirin', 'Codeine'],
  food: ['Peanut', 'Egg', 'Cow’s milk', 'Fish', 'Sesame', 'Wheat'],
  environment: ['Dust mite', 'Pollen', 'Latex', 'Insect sting'],
};
export const REACTIONS = ['Rash', 'Hives', 'Swelling', 'Wheeze', 'Anaphylaxis', 'Vomiting', 'Diarrhoea', 'Itching'];

// Care programmes a child can be enrolled in, with their workflow states.
export const PROGRAMS = [
  { id: 'otp', name: 'Outpatient therapeutic programme (SAM)', states: ['Admitted', 'Week 2-4', 'Recovering', 'Cured'], outcomes: ['Cured', 'Defaulted', 'Referred', 'Died', 'Non-responder'] },
  { id: 'tsfp', name: 'Supplementary feeding (MAM)', states: ['Enrolled', 'Follow-up', 'Discharged'], outcomes: ['Recovered', 'Defaulted', 'Referred to OTP'] },
  { id: 'scd', name: 'Sickle cell clinic', states: ['Active', 'On hydroxyurea', 'Transferred'], outcomes: ['Transferred', 'Lost to follow-up', 'Died'] },
  { id: 'asthma', name: 'Asthma care', states: ['Intermittent', 'Persistent', 'Controlled'], outcomes: ['Discharged', 'Transferred'] },
  { id: 'epi', name: 'Immunization (EPI)', states: ['Active', 'Completed'], outcomes: ['Completed', 'Defaulted', 'Moved'] },
];

export const NOTE_TYPES = ['Visit note', 'Progress note', 'Nursing note', 'Discharge summary', 'Referral letter'];
