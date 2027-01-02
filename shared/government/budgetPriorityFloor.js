// Prednost kase u budžetu vlade (REQ-SW-736, REQ-SW-758): priority = { need, target, reserved, label }. Ušteđeno ostaje
// namjensko, a od slobodnog novca kasa dobija najviše PRIORITY_SHARE i nikad više nego što joj još fali.
const PRIORITY_SHARE = 0.5;

const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;

// { saved, added } koliko novca ciklusa ide kasi prije poređenja ponuda; available: slobodan novac vlade.
function resolvePriorityAmount(priority, available) {
  if (!priority) return { saved: 0, added: 0 };
  const saved = Math.min(Math.max(0, Number(priority.reserved) || 0), Math.max(0, available));
  return { saved, added: Math.min(Math.max(0, Number(priority.need) || 0), Math.max(0, available - saved) * PRIORITY_SHARE) };
}

// Koliko je rezervisano, koliko fali i zašto uplata izostaje (REQ-SW-758).
function describePriority(label, priority, added) {
  const reserve = priority.target ? `rezervisano ${eur(priority.reserved)} od ${eur(priority.target)}, ` : '';
  const state = `${priority.label}, ${reserve}fali još ${eur(priority.need)}`;
  return added >= 1
    ? `Prednost: ${label} dobija ${eur(added)} (${state}).`
    : `Prednost: ${label} bez nove uplate, priliv ide na obaveze; rezerva se prenosi (${state}).`;
}

export { PRIORITY_SHARE, describePriority, resolvePriorityAmount };
