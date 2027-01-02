import { sumPowerPoints } from '../diplomacy/neighborPowers.js';

// Predlozi UN rezolucija AI ministra spoljnih poslova (REQ-SW-565) — helperi.
const HARMFUL_MEASURES = new Set(['war_neutrality', 'arms_trade_embargo', 'financial_sanctions']);

function nameOf(names, id) {
  return names?.get?.(id) ?? `Država ${id}`;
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
function sideForceRatio(war, side, points, confederationOf) {
  if (!points?.size) return null;
  const ours = sumPowerPoints(points, war.sides[side] ?? [], confederationOf);
  const theirs = sumPowerPoints(points, war.sides[opposingSide(side)] ?? [], confederationOf);
  if (theirs <= 0) return ours > 0 ? 2 : 1;
  return ours / theirs;
}

function pickMissionMode(ratio) {
  if (ratio === null) return 'full_support';
  if (ratio < 0.7) return 'defend_only';
  if (ratio < 1.1) return 'restore_territory';
  return 'full_support';
}

function enemiesByStrength(world, points) {
  return [...(world.enemies ?? [])].sort((left, right) => (points.get(right) ?? 0) - (points.get(left) ?? 0) || left - right);
}

function strongestEnemy(world, points) {
  return enemiesByStrength(world, points)[0] ?? null;
}

function hasActiveMeasure(snapshot, measureType, stateId) {
  return snapshot.resolutions.some((resolution) => {
    if (resolution.status !== 'pending' && !(resolution.status === 'adopted' && !resolution.isRevoked)) return false;
    return (resolution.measures ?? []).some((measure) => measure.measureType === measureType
      && (measure.states ?? []).some((entry) => Number(entry.stateId) === stateId));
  });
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
  hitsUs,
  involvesUs,
  nameOf,
  opposingSide,
  ourWarSide,
  pickMissionMode,
  sideForceRatio,
  enemiesByStrength,
  strongestEnemy,
  wantsProposal
};
