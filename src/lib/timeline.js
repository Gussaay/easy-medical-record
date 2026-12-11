// Longitudinal patient timeline (DIME "clinical memory" idea):
// every event for one child, newest first, in one place.
export function patientTimeline(state, patientId) {
  const events = [];
  const push = (at, kind, title, detail = '') => {
    if (at) events.push({ at: new Date(at).getTime(), kind, title, detail });
  };
  for (const e of state.encounters || []) {
    if (e.patientId === patientId) push(e.at || e.date || e.start, 'visit', `Visit${e.type ? ` · ${e.type}` : ''}`, e.reason || e.chiefComplaint || '');
  }
  for (const o of state.orders || []) {
    if (o.patientId === patientId) push(o.at || o.orderedAt, o.kind || 'order', o.name || o.drug || 'Order', o.status || '');
  }
  for (const r of state.results || []) {
    if (r.patientId === patientId) push(r.at || r.date, 'result', r.name || 'Result', r.value || '');
  }
  for (const n of state.notes || []) {
    if (n.patientId === patientId) push(n.at, 'note', n.type || 'Note', String(n.text || '').slice(0, 120));
  }
  for (const l of state.foodLadders || []) {
    if (l.patientId === patientId) {
      push(l.startedAt, 'ladder', `Food ladder · ${l.protocolId}`, l.status);
      for (const entry of l.log || []) push(entry.at, 'ladder', `${l.protocolId}: ${entry.outcome}`, entry.note || '');
    }
  }
  for (const pkg of state.packages || []) {
    if (pkg.patientId === patientId) push(pkg.boughtAt, 'package', `Package · ${pkg.name}`, `${pkg.used}/${pkg.total} used`);
  }
  for (const a of state.appointments || []) {
    if (a.patientId === patientId) push(a.at, 'appointment', 'Appointment', a.status || '');
  }
  return events.filter((e) => Number.isFinite(e.at)).sort((a, b) => b.at - a.at);
}
