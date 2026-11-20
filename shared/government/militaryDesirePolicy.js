// Zelja vojne kase za budzet premijera (REQ-SW-547, REQ-SW-548, REQ-SW-549).
// U ratu: jaca zelja (+35%); invests samo dok kasa nije vec prezasićena viskom.
const WARTIME_DESIRE_FACTOR = 1.35;

function resolveMilitaryDesire({ fill = 0, growth = 0, atWar = false, cap = 0, surplus = 0 }) {
  const base = Math.max(0, Number(fill) || 0) + Math.max(0, Number(growth) || 0);
  let desired = base;
  if (atWar && desired > 0) desired = Math.round(desired * WARTIME_DESIRE_FACTOR);
  desired = Math.min(Math.max(0, Number(cap) || 0), desired);
  const funded = Math.max(0, Number(surplus) || 0) > Math.max(desired, 1) * 2;
  return {
    desired,
    invests: Boolean(atWar && desired > 0 && !funded),
    boosted: Boolean(atWar && base > 0),
    funded
  };
}

export { WARTIME_DESIRE_FACTOR, resolveMilitaryDesire };
