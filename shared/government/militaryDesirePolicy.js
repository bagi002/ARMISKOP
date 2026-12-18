// Zelja vojne kase za budzet premijera (REQ-SW-547, REQ-SW-548, REQ-SW-549).
// U ratu: jaca zelja (+35%); invests samo dok kasa nije vec prezasićena viskom.
const WARTIME_DESIRE_FACTOR = 1.35;

// goalLeanFactor (REQ-SW-686): blagi faktor iz nacionalnih ciljeva (npr. status_quo smanjuje zelju).
// secessionDesireFactor (REQ-SW-693): KF vs separatist — jaca zelja dok zaostaje (B pa A).
// preparationFactor / preparationReserve (REQ-SW-896): priprema AI republike za nezavisnost u miru, 1..1.3 i rezerva kase.
// reclaimFactor (REQ-SW-927): u miru 1..1.3 dok protivnik drzi gradove drzave.
// threatFactor (REQ-SW-715): u miru 0.9..1.4 prema prijetnji susjeda; u ratu se ne koristi.
function resolveMilitaryDesire({
  fill = 0, growth = 0, atWar = false, cap = 0, surplus = 0, goalLeanFactor = 1, secessionDesireFactor = 1, threatFactor = 1,
  preparationFactor = 1, preparationReserve = 0, reclaimFactor = 1
}) {
  const base = Math.max(0, Number(fill) || 0) + Math.max(0, Number(growth) || 0);
  let desired = base;
  if (atWar && desired > 0) desired = Math.round(desired * WARTIME_DESIRE_FACTOR);
  const threat = Number(threatFactor);
  if (!atWar && Number.isFinite(threat) && threat > 0) desired = Math.round(desired * Math.max(0.5, Math.min(1.5, threat)));
  const lean = Number.isFinite(Number(goalLeanFactor)) ? Math.max(0.7, Math.min(1.25, Number(goalLeanFactor))) : 1;
  desired = Math.round(desired * lean);
  const secession = Number.isFinite(Number(secessionDesireFactor))
    ? Math.max(1, Math.min(2, Number(secessionDesireFactor)))
    : 1;
  if (secession > 1 && desired > 0) desired = Math.round(desired * secession);
  const reclaim = atWar ? 1 : Math.max(1, Math.min(1.3, Number(reclaimFactor) || 1));
  desired = Math.round(desired * reclaim);
  const preparation = !atWar && Number(preparationFactor) > 1 ? Math.min(1.3, Number(preparationFactor)) : 1;
  const reserve = preparation > 1 ? Math.max(0, Number(preparationReserve) || 0) : 0;
  if (preparation > 1) desired = Math.max(Math.round(desired * preparation), reserve);
  desired = Math.min(Math.max(0, Number(cap) || 0), desired);
  const funded = Math.max(0, Number(surplus) || 0) > Math.max(desired, 1) * 2;
  return {
    desired,
    invests: Boolean(atWar && desired > 0 && !funded) || Boolean(secession > 1 && desired > 0 && !funded)
      || Boolean(preparation > 1 && desired > 0 && !funded),
    boosted: Boolean(atWar && base > 0),
    secessionBoosted: Boolean(secession > 1 && base > 0),
    reclaimBoosted: reclaim > 1 && base > 0,
    preparationBoosted: preparation > 1 && desired > 0,
    funded
  };
}

export { WARTIME_DESIRE_FACTOR, resolveMilitaryDesire };
