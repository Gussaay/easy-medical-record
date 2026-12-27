// production.js: Phase 2's data shape. The clinic's state is mirrored to
// Firestore as one JSON document per slice under
// facilities/{facilityId}/state/{slice}, so the existing store and reducer
// keep working unchanged while the data becomes real: backed up, shared
// between devices, and behind Firebase Auth. Pure functions, tested.
//
// This is a bridge, not the end state: the per-document model in
// firestore.rules (patients/{id}/encounters/{id}, signed visits immutable)
// is where a slice graduates to when it outgrows a JSON document
// (Firestore's 1 MB document limit is the ceiling to watch).

export const SLICES = [
  'patients', 'encounters', 'tickets', 'appointments', 'visits', 'vitals',
  'conditions', 'orders', 'results', 'dispenses', 'admissions', 'enrollments',
  'notes', 'attachments', 'lists', 'stock', 'telemed', 'alerts', 'charges',
  'vaccineLog', 'obs', 'audit', 'facilityName', 'visitFee',
  'clinics', 'departments', 'doctors', 'activeClinicId',
];

/** The parts of state that belong in the cloud (device-local settings stay home). */
export function stateToDocs(state) {
  const out = {};
  for (const k of SLICES) if (state && state[k] !== undefined) out[k] = state[k];
  return out;
}

/** The inverse: cloud documents back into a (partial) state object. */
export function docsToState(docs) {
  const out = {};
  for (const k of SLICES) if (docs && docs[k] !== undefined) out[k] = docs[k];
  return out;
}

const MODE_KEY = 'emr-mode';

/** 'production' when this device works on the real clinic data. */
export function isProductionMode() {
  try { return localStorage.getItem(MODE_KEY) === 'production'; } catch { return false; }
}

export function setProductionMode(on) {
  try { localStorage.setItem(MODE_KEY, on ? 'production' : 'demo'); } catch { /* private mode */ }
}

/** Map a staff/{uid} document into the user shape access.js expects. */
export function staffToUser(uid, data, email = '') {
  if (!data) return null;
  return {
    uid,
    name: data.name || email,
    roles: Array.isArray(data.roles) ? data.roles : [],
    facilities: Array.isArray(data.facilities) ? data.facilities : [],
  };
}
