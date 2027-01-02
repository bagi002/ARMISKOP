// Cilj jacanja vojske dok protivnik drzi gradove drzave (REQ-SW-926, REQ-SW-927, Issue #415).
// Odvojen od trke u naoruzanju (REQ-SW-886). Brojke cekaju potvrdu vlasnika.
const RECLAIM_ARMAMENT = Object.freeze({
  label: 'Jačanje vojske za oslobođenje gradova',
  // Jacina cilja 0.4..1 prema udjelu izgubljenih gradova u svim nasim gradovima (drzani + izgubljeni).
  baseIntensity: 0.4,
  // Vrijednost cilja snage u ponudi ministra odbrane najvise x1.5 (REQ-SW-1524).
  budgetBoost: 0.5,
  // Cilj snage: 1.1x najjaceg drzaoca gradova, u koraku najvise 1.5x sadasnje snage.
  holderMargin: 1.1,
  maxStep: 1.5
});

const round2 = (value) => Math.round(value * 100) / 100;

// cities: [{ cityId, holderId }] koje drzi protivnik; heldCount: broj gradova koje drzava drzi.
// Vraca { cityIds, holderIds, intensity, budgetFactor } ili null.
function resolveReclaimArmament({ cities = [], heldCount = 0 } = {}) {
  const cityIds = [...new Set(cities.map((city) => Number(city.cityId)))];
  if (!cityIds.length) return null;
  const share = cityIds.length / (cityIds.length + Math.max(0, Number(heldCount) || 0));
  const intensity = RECLAIM_ARMAMENT.baseIntensity + (1 - RECLAIM_ARMAMENT.baseIntensity) * share;
  return {
    cityIds,
    holderIds: [...new Set(cities.map((city) => Number(city.holderId)))],
    intensity: round2(intensity),
    budgetFactor: round2(1 + RECLAIM_ARMAMENT.budgetBoost * intensity)
  };
}

// Ciljna snaga za trku (resolveArmsRace): strengthByState je Map(drzava -> snaga jedinica).
function resolveReclaimStrength(holderIds, strengthByState, ownStrength) {
  const strongest = Math.max(0, ...[...(holderIds ?? [])].map((id) => strengthByState.get(Number(id)) ?? 0));
  return Math.min(strongest * RECLAIM_ARMAMENT.holderMargin, Math.max(ownStrength, 1) * RECLAIM_ARMAMENT.maxStep);
}

export { RECLAIM_ARMAMENT, resolveReclaimArmament, resolveReclaimStrength };
