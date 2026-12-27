import { describe, it, expect } from 'vitest';
import {
  makeThread, approveThread, blockThread, canMessage, addMessage, inviteUrl,
  tokenOk, officeOpen, requestThread, markRead, setMessageStatus, addReaction,
  auditEvent, normalizeThread, REACTIONS,
} from './connect.js';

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

describe('connect P0/P1 model', () => {
  it('request records names + time and audits, without opening the gate', () => {
    const t = requestThread(makeThread({ patientName: 'Child' }), { guardianName: 'Mum', patientName: 'Child' });
    expect(t.guardianName).toBe('Mum');
    expect(t.requestedAt).toBeTruthy();
    expect(canMessage(t)).toBe(false);
    expect(t.audit.map((a) => a.type)).toContain('request');
  });

  it('approve/block audit who + when', () => {
    const t = blockThread(approveThread(makeThread(), 'Dr A'), 'Nurse B');
    const kinds = t.audit.map((a) => `${a.type}:${a.who}`);
    expect(kinds).toContain('approve:Dr A');
    expect(kinds).toContain('block:Nurse B');
    expect(t.audit.every((a) => a.at)).toBe(true);
    expect(t.blockedAt).toBeTruthy();
  });

  it('messages carry status, staff identity, replyTo, reactions; unread per side', () => {
    let t = approveThread(makeThread(), 'Dr A');
    t = addMessage(t, { id: 'm1', by: 'guardian', text: 'salam', status: 'delivered' });
    expect(t.unreadClinic).toBe(1);
    expect(t.unreadGuardian).toBe(0);
    expect(t.lastMessageAt).toBe(t.messages[0].at);
    t = addMessage(t, {
      id: 'm2', by: 'clinic', text: 'reply', status: 'sending',
      staffName: 'Dr A', staffRole: 'clinician',
      replyTo: { id: 'm1', text: 'salam', by: 'guardian' },
    });
    const m2 = t.messages[1];
    expect(m2.status).toBe('sending');
    expect(m2.staffName).toBe('Dr A');
    expect(m2.replyTo.id).toBe('m1');
    expect(m2.reactions).toEqual({});
    expect(t.unreadGuardian).toBe(1);
    // Guardian messages never carry staff identity; duplicates are dropped.
    expect(t.messages[0].staffName).toBeNull();
    expect(addMessage(t, { id: 'm2', by: 'clinic', text: 'again' }).messages).toHaveLength(2);
    expect(t.audit.filter((a) => a.type === 'message')).toHaveLength(2);
  });

  it('status moves forward only; failed can retry to sending', () => {
    let t = addMessage(approveThread(makeThread()), { id: 'm1', by: 'clinic', text: 'x', status: 'sending' });
    t = setMessageStatus(t, 'm1', 'sent');
    t = setMessageStatus(t, 'm1', 'read');
    t = setMessageStatus(t, 'm1', 'delivered'); // stale ack: no downgrade
    expect(t.messages[0].status).toBe('read');
    let f = addMessage(approveThread(makeThread()), { id: 'm9', by: 'clinic', text: 'y', status: 'sending' });
    f = setMessageStatus(f, 'm9', 'failed');
    f = setMessageStatus(f, 'm9', 'sending');
    expect(f.messages[0].status).toBe('sending');
    expect(setMessageStatus(f, 'm9', 'bogus')).toBe(f);
  });

  it('markRead zeroes one side and reads the other side’s messages', () => {
    let t = approveThread(makeThread());
    t = addMessage(t, { id: 'g1', by: 'guardian', text: 'hi', status: 'delivered' });
    t = addMessage(t, { id: 'c1', by: 'clinic', text: 'hello', status: 'sent' });
    t = markRead(t, 'clinic');
    expect(t.unreadClinic).toBe(0);
    expect(t.unreadGuardian).toBe(1);
    expect(t.messages[0].status).toBe('read');
    expect(t.messages[1].status).toBe('sent');
  });

  it('reactions are limited and toggle per side', () => {
    let t = addMessage(approveThread(makeThread()), { id: 'm1', by: 'guardian', text: 'hi' });
    t = addReaction(t, 'm1', '❤️', 'clinic');
    expect(t.messages[0].reactions['❤️']).toEqual(['clinic']);
    t = addReaction(t, 'm1', '❤️', 'clinic'); // tap again removes
    expect(t.messages[0].reactions).toEqual({});
    expect(addReaction(t, 'm1', '🔥', 'clinic')).toBe(t); // not in the limited set
    expect(REACTIONS).toEqual(['❤️', '👍', '🙏']);
  });

  it('auditEvent appends call events; normalize backfills and drops typing', () => {
    const t = auditEvent(makeThread(), 'call', 'Dr A', 'video');
    expect(t.audit.at(-1)).toMatchObject({ type: 'call', who: 'Dr A', detail: 'video' });
    const old = normalizeThread({
      id: 'talk-x', token: 'k', status: 'approved', typing: true,
      messages: [{ id: 'm1', by: 'clinic', text: 'x', at: '2026-01-01T00:00:00Z' }],
    });
    expect(old.typing).toBeUndefined();
    expect(old.unreadClinic).toBe(0);
    expect(old.lastMessageAt).toBe('2026-01-01T00:00:00Z');
    expect(old.messages[0].status).toBe('sent');
    expect(old.messages[0].reactions).toEqual({});
  });
});
