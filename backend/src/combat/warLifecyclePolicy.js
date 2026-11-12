const BATTLE_COOLDOWN_TURNS = 3;

function resolveBattleCooldown(war, currentTurnNumber) {
  const lastBattleTurn = war.lastBattleTurnNumber;

  if (lastBattleTurn === null || lastBattleTurn === undefined) {
    return { canCreateBattle: true, turnsRemaining: 0, nextAvailableTurn: currentTurnNumber };
  }

  const elapsedTurns = currentTurnNumber - Number(lastBattleTurn);
  const turnsRemaining = Math.max(0, BATTLE_COOLDOWN_TURNS - elapsedTurns);

  return {
    canCreateBattle: turnsRemaining === 0,
    turnsRemaining,
    nextAvailableTurn: Number(lastBattleTurn) + BATTLE_COOLDOWN_TURNS
  };
}

function resolveSideDestruction({ sideAWeaponCount, sideBWeaponCount }) {
  const sideADestroyed = sideAWeaponCount === 0;
  const sideBDestroyed = sideBWeaponCount === 0;

  if (sideADestroyed && sideBDestroyed) {
    return { completionReason: 'mutual_destruction', victoriousSide: null };
  }

  if (sideADestroyed) {
    return { completionReason: 'side_destroyed', victoriousSide: 'B' };
  }

  if (sideBDestroyed) {
    return { completionReason: 'side_destroyed', victoriousSide: 'A' };
  }

  return { completionReason: null, victoriousSide: null };
}

// Rat se zavrsava kada sve drzave jedne (ili obe) strane ne drze nijednu celiju (REQ-SW-218).
function resolveTerritorialDefeat({ sideAHeldCells, sideBHeldCells }) {
  const sideALost = Number(sideAHeldCells) <= 0;
  const sideBLost = Number(sideBHeldCells) <= 0;
  if (!sideALost && !sideBLost) return { completionReason: null, victoriousSide: null };
  return {
    completionReason: 'territory_lost',
    victoriousSide: sideALost && sideBLost ? null : sideALost ? 'B' : 'A'
  };
}

function resolveWarDurationMonths(startTurnNumber, endTurnNumber) {
  return Math.max(0, Number(endTurnNumber) - Number(startTurnNumber)) * 3;
}

function normalizeFrontForSideA(frontPosition, attackerSide) {
  return attackerSide === 'A' ? frontPosition : -frontPosition;
}

function resolveWarLeader({ netTerritoryForSideA, pointsDestroyedBySideA, pointsDestroyedBySideB }) {
  if (netTerritoryForSideA > 0) {
    return 'A';
  }

  if (netTerritoryForSideA < 0) {
    return 'B';
  }

  if (pointsDestroyedBySideA > pointsDestroyedBySideB) {
    return 'A';
  }

  if (pointsDestroyedBySideB > pointsDestroyedBySideA) {
    return 'B';
  }

  return null;
}

function resolveWarCompletionAfterExits({ activeSideACount, activeSideBCount }) {
  if (activeSideACount === 0 || activeSideBCount === 0) {
    return 'peace';
  }

  return null;
}

function resolveCeasefireEnd(simulation, durationMonths) {
  const absoluteMonth = Number(simulation.currentYear) * 12 + (Number(simulation.currentMonth) - 1) + durationMonths;

  return {
    turnNumber: Number(simulation.turnNumber) + durationMonths / 3,
    year: Math.floor(absoluteMonth / 12),
    month: (absoluteMonth % 12) + 1
  };
}

function resolveActiveCeasefire(agreements, currentTurnNumber) {
  return agreements
    .filter(
      (agreement) =>
        agreement.scope === 'ceasefire' && Number(agreement.ceasefireUntilTurnNumber) > Number(currentTurnNumber)
    )
    .sort((left, right) => right.ceasefireUntilTurnNumber - left.ceasefireUntilTurnNumber)[0] ?? null;
}

export {
  BATTLE_COOLDOWN_TURNS,
  normalizeFrontForSideA,
  resolveActiveCeasefire,
  resolveBattleCooldown,
  resolveCeasefireEnd,
  resolveSideDestruction,
  resolveTerritorialDefeat,
  resolveWarCompletionAfterExits,
  resolveWarDurationMonths,
  resolveWarLeader
};
