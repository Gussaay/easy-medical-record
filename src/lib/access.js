// access.js
//
// What each role may do, in one pure table. firestore.rules mirrors this table
// rule for rule, and tests/access.test.js pins both, the same arrangement as
// permissions.js in the Child Health app. Change the table and the rules
// together.

export const ROLES = ['receptionist', 'nurse', 'clinician', 'clinic_lead', 'lab_tech', 'pharmacist', 'template_approver', 'facility_admin', 'data_viewer'];

export const ACTIONS = [
  'patient.register', 'patient.read', 'patient.readNames', 'patient.merge',
  'note.write', 'note.sign', 'note.amendOwn', 'note.readAll',
  'triage.write',
  'queue.checkIn', 'queue.callNext', 'queue.manage',
  'appointment.book', 'slots.manage',
  'template.propose', 'template.publish',
  'dashboard.operations', 'dashboard.clinical', 'dashboard.aggregates',
  'users.inviteClinic', 'users.manageRoles',
  'share.create', 'audit.readPatient',
  'visit.manage', 'vitals.write', 'chart.write', 'order.write',
  'lab.work', 'lab.read', 'pharmacy.dispense', 'stock.manage',
  'ward.manage', 'ward.admit', 'program.manage', 'list.manage', 'reports.run', 'admin.system',
];

const T = true;
export const ROLE_ACTIONS = Object.freeze({
  receptionist: { 'patient.register': T, 'patient.read': T, 'patient.readNames': T, 'queue.checkIn': T, 'appointment.book': T, 'dashboard.operations': T, 'visit.manage': T, 'list.manage': T },
  nurse: { 'patient.read': T, 'patient.readNames': T, 'triage.write': T, 'queue.checkIn': T, 'dashboard.operations': T, 'visit.manage': T, 'vitals.write': T, 'ward.manage': T, 'lab.read': T, 'list.manage': T },
  clinician: { 'patient.read': T, 'patient.readNames': T, 'note.write': T, 'note.sign': T, 'note.amendOwn': T, 'queue.callNext': T, 'appointment.book': T, 'dashboard.clinical': T, 'share.create': T, 'visit.manage': T, 'vitals.write': T, 'chart.write': T, 'order.write': T, 'lab.read': T, 'ward.admit': T, 'program.manage': T, 'list.manage': T },
  clinic_lead: { 'patient.merge': T, 'patient.read': T, 'patient.readNames': T, 'note.readAll': T, 'queue.manage': T, 'queue.callNext': T, 'slots.manage': T, 'appointment.book': T, 'template.propose': T, 'dashboard.operations': T, 'dashboard.clinical': T, 'users.inviteClinic': T, 'audit.readPatient': T, 'visit.manage': T, 'chart.write': T, 'order.write': T, 'lab.read': T, 'ward.manage': T, 'ward.admit': T, 'program.manage': T, 'list.manage': T, 'reports.run': T },
  lab_tech: { 'patient.readNames': T, 'lab.work': T, 'lab.read': T },
  pharmacist: { 'patient.readNames': T, 'pharmacy.dispense': T, 'stock.manage': T, 'lab.read': T },
  template_approver: { 'template.publish': T },
  facility_admin: { 'patient.merge': T, 'patient.read': T, 'patient.readNames': T, 'note.readAll': T, 'slots.manage': T, 'template.propose': T, 'dashboard.operations': T, 'dashboard.clinical': T, 'users.inviteClinic': T, 'users.manageRoles': T, 'audit.readPatient': T, 'stock.manage': T, 'reports.run': T, 'admin.system': T, 'list.manage': T },
  data_viewer: { 'dashboard.aggregates': T },
});

/**
 * Can this user do `action` on a patient held by `facilityId`?
 * user = { roles: string[], facilities: string[] }
 * Access is the union of the user's roles, and only inside their own facilities,
 * unless a live share for that patient names them.
 */
export function can(user, action, { facilityId, share, now = Date.now() } = {}) {
  if (!user || !Array.isArray(user.roles)) return false;
  if (!ACTIONS.includes(action)) throw new Error(`Unknown action: ${action}`);
  const allowed = user.roles.some((r) => ROLE_ACTIONS[r]?.[action] === true);
  if (!allowed) return false;
  if (!facilityId) return true;
  if ((user.facilities || []).includes(facilityId)) return true;
  // A share opens reading only, never writing, and only until it expires.
  const readOnly = action === 'patient.read' || action === 'patient.readNames' || action === 'note.readAll';
  return Boolean(readOnly && share && share.toUid === user.uid && !share.revoked && share.expiresAt > now);
}

/** Template publishing needs a second person: the proposer can never approve. */
export function canPublishTemplate(user, template) {
  return can(user, 'template.publish') && template?.proposedBy !== user.uid;
}
