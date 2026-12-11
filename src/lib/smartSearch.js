// Clinic-wide smart search (DIME-style): one box finds patients,
// diagnoses, drugs, and notes across the whole practice.
export function smartSearch(state, query, limit = 20) {
  const q = String(query || '').trim().toLowerCase();
  if (q.length < 2) return [];
  const byId = Object.fromEntries((state.patients || []).map((p) => [p.id, p]));
  const hits = [];
  const add = (kind, patientId, title, detail) => {
    const p = byId[patientId];
    if (p) hits.push({ kind, patientId, patientName: p.name, title, detail });
  };
  for (const p of state.patients || []) {
    if (`${p.name} ${p.mrn || ''} ${p.phone || ''}`.toLowerCase().includes(q)) {
      hits.push({ kind: 'patient', patientId: p.id, patientName: p.name, title: p.name, detail: p.mrn || '' });
    }
  }
  for (const c of state.conditions || []) {
    if (`${c.name || ''} ${c.code || ''}`.toLowerCase().includes(q)) {
      add('diagnosis', c.patientId, c.name || c.code, c.status || '');
    }
  }
  for (const o of state.orders || []) {
    if (`${o.name || ''} ${o.drug || ''}`.toLowerCase().includes(q)) {
      add(o.kind || 'order', o.patientId, o.name || o.drug, o.status || '');
    }
  }
  for (const n of state.notes || []) {
    if (String(n.text || '').toLowerCase().includes(q)) {
      add('note', n.patientId, n.type || 'Note', String(n.text).slice(0, 80));
    }
  }
  return hits.slice(0, limit);
}
