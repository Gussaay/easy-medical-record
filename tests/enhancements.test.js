import { describe, it, expect } from 'vitest';
import ped from '../src/templates/pediatrics.v1.json';
import { validateTemplate, toObservations, notifiableHits, allFields } from '../src/lib/templateEngine.js';
import { makeMrn, checkMrn, luhn, findDuplicates, mergePatients, nameSimilarity } from '../src/lib/identity.js';
import { immunizationStatus } from '../src/lib/immunization.js';
import { runChecks } from '../src/lib/cds.js';

describe('coded template', () => {
  it('stays valid with codes and notifiable diseases', () => { expect(validateTemplate(ped)).toEqual([]); });
  it('rejects a malformed code', () => {
    const bad = JSON.parse(JSON.stringify(ped)); bad.sections[0].fields[0].code.value = 'abc';
    expect(validateTemplate(bad).join()).toMatch(/not a valid LOINC/);
  });
  it('codes every classification except very severe disease and AFP', () => {
    const missing = allFields(ped).find((f) => f.id === 'classification').options.filter((o) => !o.code).map((o) => o.value);
    expect(missing).toEqual(['very_severe_disease', 'afp']);
  });
  it('turns a visit into coded observations', () => {
    const rows = toObservations(ped, { temp: '38.4', classification: ['pneumonia', 'malaria'], plan: 'x' }, { patientId: 'p1', encounterId: 'e1', date: '2026-12-08' });
    expect(rows.find((r) => r.field === 'temp')).toMatchObject({ value: 38.4, code: { system: 'LOINC', value: '8310-5' }, unit: '°C' });
    expect(rows.filter((r) => r.field === 'classification').map((r) => r.code.value)).toEqual(['J18.9', 'B54']);
  });
  it('finds notifiable diagnoses', () => { expect(notifiableHits(ped, { classification: ['measles'] }).map((n) => n.option)).toEqual(['measles']); });
});

describe('identity', () => {
  it('adds a Luhn check digit that catches a typo', () => {
    expect(luhn('7992739871')).toBe('3');
    const m = makeMrn(184);
    expect(checkMrn(m)).toBe('ok');
    expect(checkMrn(m.replace('184', '148'))).toBe('bad-check');
    expect(checkMrn('Mohamed')).toBe('not-mrn');
  });
  it('scores names despite spelling and al-/el- prefixes', () => {
    expect(nameSimilarity('Mohamed Abdelrahim', 'Mohammed Abdelrahim')).toBeGreaterThan(0.9);
    expect(nameSimilarity('Reem Elsadig', 'Reem El-Sadig')).toBeGreaterThan(0.85);
  });
  const pts = [
    { id: 'a', name: 'Mohamed Abdelrahim', dob: '2025-10-01', phone: '0912 000 184', allergies: ['Penicillin'], growth: [{ date: '2026-01-01', weight: 8 }], vaccines: { bcg: 1 } },
    { id: 'b', name: 'Mohammed Abdel Rahim', dob: '2025-10-03', phone: '', allergies: ['Peanut'], growth: [{ date: '2026-03-01', weight: 9 }], vaccines: { bcg: 1, penta: 2 } },
    { id: 'c', name: 'Omer Khalid', dob: '2024-01-01', phone: '' },
  ];
  it('finds a likely duplicate and says why', () => {
    const d = findDuplicates({ name: 'Mohamed Abdelrahim', dob: '2025-10-02' }, pts);
    expect(d.map((x) => x.patient.id)).toEqual(['a', 'b']);
    expect(d[0].reasons).toContain('similar name');
  });
  it('merges without losing visits, allergies or doses', () => {
    const r = mergePatients({ patients: pts, encounters: [{ id: 'e', patientId: 'b' }], tickets: [], appointments: [], telemed: [], obs: [] }, 'a', 'b', 'u1');
    const a = r.patients.find((p) => p.id === 'a');
    expect(r.encounters[0].patientId).toBe('a');
    expect(a.allergies).toEqual(['Penicillin', 'Peanut']);
    expect(a.vaccines).toEqual({ bcg: 1, penta: 2 });
    expect(a.growth).toHaveLength(2);
    expect(r.patients.find((p) => p.id === 'b').mergedInto).toBe('a');
    expect(() => mergePatients({ ...r }, 'a', 'b', 'u1')).toThrow();
  });
});

describe('immunizations and checks', () => {
  const now = Date.parse('2026-12-08');
  const child = { id: 'p', dob: '2026-01-01', allergies: ['Penicillin'], vaccines: { bcg: 1, opv: 2, penta: 1, pcv: 1, rota: 1 } };
  it('lists overdue doses for a 49-week-old with one Penta dose', () => {
    const s = immunizationStatus(child, [], now);
    expect(s.find((x) => x.vaccine === 'penta')).toMatchObject({ dose: 2, status: 'overdue' });
    expect(s.find((x) => x.vaccine === 'measles')).toMatchObject({ dose: 1, status: 'overdue' });
  });
  it('counts doses ticked at visits', () => {
    const s = immunizationStatus(child, [{ patientId: 'p', values: { vaccines_today: ['penta'] } }], now);
    expect(s.find((x) => x.vaccine === 'penta').dose).toBe(3);
  });
  it('blocks amoxicillin for a penicillin allergy', () => {
    const c = runChecks({ template: ped, values: { plan: 'Amoxicillin 250 mg twice daily' }, patient: child, now });
    expect(c.find((x) => x.level === 'critical').text).toMatch(/amoxicillin/);
  });
  it('asks for a referral or follow-up after a severe classification', () => {
    expect(runChecks({ template: ped, values: { classification: ['severe_pneumonia'], plan: 'Antibiotics' }, patient: { ...child, allergies: [] }, now }).map((c) => c.id)).toContain('severe-no-plan');
    expect(runChecks({ template: ped, values: { classification: ['severe_pneumonia'], plan: 'Refer to hospital' }, patient: { ...child, allergies: [] }, now }).map((c) => c.id)).not.toContain('severe-no-plan');
  });
});
