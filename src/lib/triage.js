// The queue order: triage level first, then arrival time. A patient with a
// danger sign is emergency whatever the nurse picked.

export const LEVELS = ['emergency', 'priority', 'routine'];

export function effectiveLevel(ticket) {
  if (ticket?.triage?.dangerSigns?.length) return 'emergency';
  return LEVELS.includes(ticket?.triage?.level) ? ticket.triage.level : 'routine';
}

export function orderQueue(tickets) {
  return [...tickets].sort((a, b) => {
    const d = LEVELS.indexOf(effectiveLevel(a)) - LEVELS.indexOf(effectiveLevel(b));
    return d !== 0 ? d : a.arrivedAt - b.arrivedAt;
  });
}

export const STEPS = ['checkin', 'triage', 'waiting', 'consult', 'done'];

export function nextStep(step, ticket) {
  // Danger signs skip the waiting column and go straight to a clinician.
  if (step === 'triage' && effectiveLevel(ticket) === 'emergency') return 'consult';
  const i = STEPS.indexOf(step);
  return i < 0 || i === STEPS.length - 1 ? step : STEPS[i + 1];
}

export function minutesWaiting(ticket, now = Date.now()) {
  return Math.max(0, Math.round((now - ticket.stepSince) / 60000));
}
