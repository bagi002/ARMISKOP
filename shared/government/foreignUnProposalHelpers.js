// Predlozi UN rezolucija AI ministra spoljnih poslova (REQ-SW-565) — helperi.
const HARMFUL_MEASURES = new Set(['war_neutrality', 'arms_trade_embargo', 'financial_sanctions']);

function nameOf(names, id) {
  return names?.get?.(id) ?? `Drzava ${id}`;
}

function involvesUs(war, world) {
  const ids = [...(war.sides?.A ?? []), ...(war.sides?.B ?? [])];
  return ids.some((id) => world.ownStates.has(id) || world.allies.has(id));
}

// Strana na kojoj smo mi ili saveznik; null ako nismo u ratu.
function ourWarSide(war, world) {
  if ((war.sides?.A ?? []).some((id) => world.ownStates.has(id) || world.allies.has(id))) return 'A';
  if ((war.sides?.B ?? []).some((id) => world.ownStates.has(id) || world.allies.has(id))) return 'B';
  return null;
}

function opposingSide(side) {
  return side === 'A' ? 'B' : 'A';
}

function hitsUs(world, resolution, wars) {
  if ((resolution.targetStateIds ?? []).some((id) => world.ownStates.has(Number(id)))) return true;
  const measureHit = (resolution.measures ?? []).some((measure) => HARMFUL_MEASURES.has(measure.measureType)
    && measure.isInForce !== false
    && (measure.states ?? []).some((entry) => world.ownStates.has(entry.stateId)));
  if (measureHit) return true;
  const ruleHit = (resolution.rules ?? []).some((rule) => rule.targetScope === 'state'
    && world.ownStates.has(Number(rule.targetStateId)));
  if (ruleHit) return true;
  const mandate = resolution.warMandate;
  if (!mandate) return false;
  const war = wars.find((entry) => entry.warId === Number(mandate.warId));
  if (!war) return false;
  const opposed = war.sides[opposingSide(mandate.side)] ?? [];
  return opposed.some((id) => world.ownStates.has(id));
}

// Jacina nase strane vs protivnicke (poeni vojske); null bez podataka.
function sideForceRatio(war, side, points) {
  if (!points?.size) return null;
  const ours = (war.sides[side] ?? []).reduce((sum, id) => sum + (points.get(id) ?? 0), 0);
  const theirs = (war.sides[opposingSide(side)] ?? []).reduce((sum, id) => sum + (points.get(id) ?? 0), 0);
  if (theirs <= 0) return ours > 0 ? 2 : 1;
  return ours / theirs;
}

function pickMissionMode(ratio) {
  if (ratio === null) return 'full_support';
  if (ratio < 0.7) return 'defend_only';
  if (ratio < 1.1) return 'restore_territory';
  return 'full_support';
}

function strongestEnemy(world, points) {
  if (!world.enemies?.size) return null;
  return [...world.enemies].sort((left, right) => (points.get(right) ?? 0) - (points.get(left) ?? 0) || left - right)[0];
}

function hasActiveMeasure(snapshot, measureType, stateId) {
  return snapshot.resolutions.some((resolution) => {
    if (resolution.status !== 'pending' && !(resolution.status === 'adopted' && !resolution.isRevoked)) return false;
    return (resolution.measures ?? []).some((measure) => measure.measureType === measureType
      && (measure.states ?? []).some((entry) => Number(entry.stateId) === stateId));
  });
}

function hasActivePeacekeeping(snapshot) {
  return snapshot.resolutions.some((resolution) => resolution.peacekeepingMission
    && (resolution.status === 'pending' || (resolution.status === 'adopted' && !resolution.isRevoked)));
}

function wantsProposal(params, flag, atWar) {
  if (params[flag]) return true;
  // U ratu AI sam predlaze kljucne rezolucije i kad su zastavice iskljucene (GM moze autoProposeInConflict=false).
  if (params.autoProposeInConflict === false) return false;
  return Boolean(atWar);
}

export {
  HARMFUL_MEASURES,
  hasActiveMeasure,
  hasActivePeacekeeping,
  hitsUs,
  involvesUs,
  nameOf,
  opposingSide,
  ourWarSide,
  pickMissionMode,
  sideForceRatio,
  strongestEnemy,
  wantsProposal
};
