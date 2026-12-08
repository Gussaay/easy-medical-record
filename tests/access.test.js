import { describe, it, expect } from 'vitest';
import { can, canPublishTemplate, ROLE_ACTIONS, ACTIONS, ROLES } from '../src/lib/access.js';

const user = (roles, extra = {}) => ({ uid: 'u1', roles, facilities: ['f1'], ...extra });

describe('access table', () => {
  it('only names known roles and actions', () => {
    expect(Object.keys(ROLE_ACTIONS).sort()).toEqual([...ROLES].sort());
    for (const acts of Object.values(ROLE_ACTIONS)) for (const a of Object.keys(acts)) expect(ACTIONS).toContain(a);
  });
  it('is frozen so no caller can widen it', () => {
    expect(Object.isFrozen(ROLE_ACTIONS)).toBe(true);
  });
});

describe('can', () => {
  it('lets a receptionist register but not write notes', () => {
    expect(can(user(['receptionist']), 'patient.register', { facilityId: 'f1' })).toBe(true);
    expect(can(user(['receptionist']), 'note.write', { facilityId: 'f1' })).toBe(false);
  });
  it('keeps users inside their facilities', () => {
    expect(can(user(['clinician']), 'patient.read', { facilityId: 'f2' })).toBe(false);
  });
  it('opens another facility through a live share, read only', () => {
    const share = { toUid: 'u1', expiresAt: 2000, revoked: false };
    expect(can(user(['clinician']), 'patient.read', { facilityId: 'f2', share, now: 1000 })).toBe(true);
    expect(can(user(['clinician']), 'note.write', { facilityId: 'f2', share, now: 1000 })).toBe(false);
    expect(can(user(['clinician']), 'patient.read', { facilityId: 'f2', share, now: 3000 })).toBe(false);
    expect(can(user(['clinician']), 'patient.read', { facilityId: 'f2', share: { ...share, revoked: true }, now: 1000 })).toBe(false);
  });
  it('never shows names to a data viewer', () => {
    expect(can(user(['data_viewer']), 'patient.readNames')).toBe(false);
    expect(can(user(['data_viewer']), 'dashboard.aggregates')).toBe(true);
  });
  it('refuses unknown actions loudly', () => {
    expect(() => can(user(['nurse']), 'patient.delete')).toThrow();
  });
  it('needs a second person to publish a template', () => {
    const approver = user(['template_approver']);
    expect(canPublishTemplate(approver, { proposedBy: 'u2' })).toBe(true);
    expect(canPublishTemplate(approver, { proposedBy: 'u1' })).toBe(false);
  });
});
