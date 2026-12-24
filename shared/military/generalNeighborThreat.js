// Prijetnja susjeda za spremnost vojske (REQ-SW-521). Konfederacija je jedan blok: vojska konfederacije i
// njenih clanica se sabira, bez obzira koja clanica drzi granicne celije.
function blocKey(world, stateId) {
  return world.confederationOf?.get(Number(stateId)) ?? Number(stateId);
}

function isReady(unit) {
  return unit.zone === 'active' || unit.phase === 'leaving';
}

// Ukupna snaga bloka (sve jedinice na mapi) ili samo spremna (aktivna i u aktivaciji).
function blocStrength(world, stateId, { readyOnly = false } = {}) {
  const key = blocKey(world, stateId);
  return world.units.filter((unit) => blocKey(world, unit.stateId) === key && (!readyOnly || isReady(unit)))
    .reduce((sum, unit) => sum + unit.strength, 0);
}

// Najjaci strani blok medju susjedima i neprijateljima: { key, name, strength } spremne snage.
function strongestThreat(world, neighborIds) {
  const keys = new Set([...neighborIds, ...world.enemyStates].map((stateId) => blocKey(world, stateId)));
  return [...keys].map((key) => ({ key, name: world.stateNames?.[key] ?? `država #${key}`, strength: blocStrength(world, key, { readyOnly: true }) }))
    .sort((left, right) => right.strength - left.strength || left.key - right.key)[0] ?? null;
}

// Ciljna spremna snaga vojske: bar keepActivePercent ukupne snage i bar matchNeighborPercent spremne snage
// najjaceg susjeda (podijeljeno na vojske drzave); nikad vise od ukupne snage.
function resolveActiveTarget(world, neighborIds, params) {
  const units = world.armyUnits.filter((unit) => unit.zone === 'active' || unit.zone === 'formation');
  const total = units.reduce((sum, unit) => sum + unit.strength, 0);
  const ready = units.filter(isReady).reduce((sum, unit) => sum + unit.strength, 0);
  const threat = strongestThreat(world, neighborIds);
  const share = (threat?.strength ?? 0) * (Number(params.matchNeighborPercent ?? 60) / 100) / Math.max(1, world.stateArmyCount ?? 1);
  const target = Math.min(total, Math.max(total * Number(params.keepActivePercent) / 100, share));
  return { total, ready, target, threat };
}

export { blocKey, blocStrength, isReady, resolveActiveTarget, strongestThreat };
