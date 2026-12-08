import { describe, it, expect } from 'vitest';
import { createSession, linkProblem, pendingCapture, applyCapture, appendTo, intakeVisible, INTAKE, newToken } from '../src/lib/telemed.js';
import { openChannel } from '../src/lib/channel.js';
import ped from '../src/templates/pediatrics.v1.json';
import { allFields } from '../src/lib/templateEngine.js';

describe('visit links', () => {
  it('makes long random tokens', () => {
    const a = newToken(), b = newToken();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(a).not.toBe(b);
  });
  it('expires after a day and after the visit ends', () => {
    const s = createSession({ patientId: 'p1', clinician: 'Dr', now: 0 });
    expect(linkProblem(s, 1000)).toBe(null);
    expect(linkProblem(s, 25 * 36e5)).toMatch(/expired/);
    expect(linkProblem({ ...s, status: 'ended' }, 1000)).toMatch(/ended/);
    expect(linkProblem(undefined)).toMatch(/not valid/);
  });
  it('refuses unknown modes', () => {
    expect(() => createSession({ patientId: 'p1', mode: 'fax' })).toThrow();
  });
});

describe('live capture', () => {
  it('only asks questions that feed real template fields', () => {
    const ids = new Set(allFields(ped).map((f) => f.id));
    for (const q of INTAKE) expect(ids.has(q.id)).toBe(true);
  });
  it('shows follow-up questions only for ticked symptoms', () => {
    const q = INTAKE.find((x) => x.id === 'fever_days');
    expect(intakeVisible(q, { symptoms: ['cough'] })).toBe(false);
    expect(intakeVisible(q, { symptoms: ['fever'] })).toBe(true);
  });
  it('lists only answers the visit does not have yet', () => {
    expect(pendingCapture({ temp: 38.2, symptoms: ['fever'], weight: '' }, { symptoms: ['fever'] })).toEqual({ temp: 38.2 });
  });
  it('merges lists without dropping what the clinician entered', () => {
    expect(applyCapture({ symptoms: ['cough'] }, { symptoms: ['fever', 'cough'], temp: 38.2 })).toEqual({ symptoms: ['cough', 'fever'], temp: '38.2' });
  });
  it('appends chat lines to a text field', () => {
    expect(appendTo({ main_complaint: 'Fever' }, 'main_complaint', 'Since Sunday')).toEqual({ main_complaint: 'Fever\nSince Sunday' });
  });
});

describe('channel', () => {
  it('delivers once to the other side and never echoes', () => {
    const got = [], mine = [];
    const a = openChannel('t1', (m) => mine.push(m));
    const b = openChannel('t1', (m) => got.push(m));
    a.send('chat', { text: 'hello' });
    expect(got).toHaveLength(1);
    expect(got[0].data.text).toBe('hello');
    expect(mine).toHaveLength(0);
    a.close(); b.close();
  });
});
