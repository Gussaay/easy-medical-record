// Session packages (Medicolize-style): sell a bundle of visits or
// sessions, track used/remaining, tell the parent the balance.
export function newPackage(patientId, { name, sessions, price }) {
  return {
    patientId, name, total: Number(sessions) || 0, used: 0,
    price: Number(price) || 0, boughtAt: Date.now(), log: [],
  };
}

export function useSession(pkg, note = '') {
  if (pkg.used >= pkg.total) return pkg;
  return { ...pkg, used: pkg.used + 1, log: [...pkg.log, { at: Date.now(), note }] };
}

export function packageBalanceText(pkg, patientName) {
  const left = pkg.total - pkg.used;
  return `باقة ${pkg.name} — ${patientName || ''}\nالمتبقي: ${left} من ${pkg.total} جلسة/زيارة.\nشكراً لثقتكم.`;
}
