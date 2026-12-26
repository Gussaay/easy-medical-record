import { describe, it, expect } from 'vitest';
import { makeThread, approveThread, blockThread, canMessage, addMessage, inviteUrl, tokenOk, officeOpen } from './connect.js';

describe('connect approval gate', () => {
  it('a new thread cannot message until approved', () => {
    const t = makeThread({ patientName: 'Test' });
    expect(canMessage(t)).toBe(false);
    expect(addMessage(t, { by: 'guardian', text: 'hello' }).messages).toHaveLength(0);
    const ok = approveThread(t);
    expect(canMessage(ok)).toBe(true);
    expect(addMessage(ok, { by: 'guardian', text: 'hello' }).messages).toHaveLength(1);
  });
  it('blocked threads stay silent', () => {
    const t = blockThread(approveThread(makeThread()));
    expect(canMessage(t)).toBe(false);
  });
  it('invite link carries id + token, never a phone number', () => {
    const t = makeThread();
    const url = inviteUrl(t, 'https://example.web.app');
    expect(url).toContain(`#/talk/${t.id}?k=${t.token}`);
    expect(tokenOk(t, t.token)).toBe(true);
    expect(tokenOk(t, 'wrong')).toBe(false);
  });
  it('office hours gate', () => {
    const s = { enabled: true, from: '16:00', to: '22:00' };
    expect(officeOpen(s, new Date(2026, 0, 1, 17, 0))).toBe(true);
    expect(officeOpen(s, new Date(2026, 0, 1, 9, 0))).toBe(false);
    expect(officeOpen({ enabled: false }, new Date(2026, 0, 1, 3, 0))).toBe(true);
  });
});
