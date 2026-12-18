// Cilj jacanja vojske dok protivnik drzi gradove drzave (REQ-SW-926, REQ-SW-927, Issue #415).
// Odvojen od trke u naoruzanju (REQ-SW-886). Brojke cekaju potvrdu vlasnika.
const RECLAIM_ARMAMENT = Object.freeze({
  label: 'Jacanje vojske za oslobodjenje gradova',
  // Jacina cilja 0.4..1 prema udjelu izgubljenih gradova u svim nasim gradovima (drzani + izgubljeni).
  baseIntensity: 0.4,
  // Tezina kase Vojska u budzetu najvise x1.5, zelja za vojsku u miru najvise x1.3.
  budgetBoost: 0.5,
  desireBoost: 0.3,
  // U miru vojska sa obaveznim izdacima ne prelazi ovaj dio priliva zbog cilja.
  maxMilitarySharePercent: 80,
  // Cilj snage: 1.1x najjaceg drzaoca gradova, u koraku najvise 1.5x sadasnje snage.
  holderMargin: 1.1,
  maxStep: 1.5
});

const round2 = (value) => Math.round(value * 100) / 100;

// cities: [{ cityId, holderId }] koje drzi protivnik; heldCount: broj gradova koje drzava drzi.
// Vraca { cityIds, holderIds, intensity, budgetFactor, desireFactor } ili null.
function resolveReclaimArmament({ cities = [], heldCount = 0 } = {}) {
  const cityIds = [...new Set(cities.map((city) => Number(city.cityId)))];
  if (!cityIds.length) return null;
  const share = cityIds.length / (cityIds.length + Math.max(0, Number(heldCount) || 0));
  const intensity = RECLAIM_ARMAMENT.baseIntensity + (1 - RECLAIM_ARMAMENT.baseIntensity) * share;
  return {
    cityIds,
    holderIds: [...new Set(cities.map((city) => Number(city.holderId)))],
    intensity: round2(intensity),
    budgetFactor: round2(1 + RECLAIM_ARMAMENT.budgetBoost * intensity),
    desireFactor: round2(1 + RECLAIM_ARMAMENT.desireBoost * intensity)
  };
}

// Najveca zelja kase Vojska: obavezno + zelja iznad viska kase staje u maxMilitarySharePercent priliva ciklusa.
function capReclaimDesire({ desired, mandatoryCycle = 0, balanceCredit = 0, incomeCycle = 0 }) {
  const room = Math.max(0, (incomeCycle * RECLAIM_ARMAMENT.maxMilitarySharePercent) / 100 - mandatoryCycle);
  return Math.min(desired, Math.round(room + Math.max(0, balanceCredit)));
}

// Ciljna snaga za trku (resolveArmsRace): strengthByState je Map(drzava -> snaga jedinica).
function resolveReclaimStrength(holderIds, strengthByState, ownStrength) {
  const strongest = Math.max(0, ...[...(holderIds ?? [])].map((id) => strengthByState.get(Number(id)) ?? 0));
  return Math.min(strongest * RECLAIM_ARMAMENT.holderMargin, Math.max(ownStrength, 1) * RECLAIM_ARMAMENT.maxStep);
}

export { RECLAIM_ARMAMENT, capReclaimDesire, resolveReclaimArmament, resolveReclaimStrength };
