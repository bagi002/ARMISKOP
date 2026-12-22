function buildBattleCategoryLossRows(attacker, defender) {
  const categoryEntries = [...(attacker.categoryTotals ?? []), ...(defender.categoryTotals ?? [])];
  const categories = new Map();

  for (const entry of categoryEntries) {
    if (!categories.has(entry.category)) {
      categories.set(entry.category, entry.label ?? entry.category);
    }
  }

  for (const category of [
    ...Object.keys(attacker.losses?.byCategory ?? {}),
    ...Object.keys(defender.losses?.byCategory ?? {})
  ]) {
    if (!categories.has(category)) {
      categories.set(category, category);
    }
  }

  return [...categories].map(([category, label]) => ({
    category,
    label,
    attackerLostQuantity: Number(attacker.losses?.byCategory?.[category]?.quantity) || 0,
    defenderLostQuantity: Number(defender.losses?.byCategory?.[category]?.quantity) || 0
  }));
}

function resolveFrontScalePercent(position, targetTerritory, backlineTerritory) {
  const range = targetTerritory + backlineTerritory;

  if (range <= 0) {
    return 50;
  }

  return ((Number(position) + backlineTerritory) / range) * 100;
}

function buildFrontMarkers(battle) {
  const { targetTerritory, backlineTerritory, attackerThreshold } = battle;
  const toPercent = (position) => resolveFrontScalePercent(position, targetTerritory, backlineTerritory);

  return [
    { key: 'backline', position: -backlineTerritory, caption: 'Cijelo zaleđe izgubljeno', tone: 'defender' },
    { key: 'origin', position: 0, caption: 'Početna linija', tone: 'neutral' },
    { key: 'threshold', position: attackerThreshold, caption: 'Prag napadača (50%)', tone: 'attacker' },
    { key: 'target', position: targetTerritory, caption: 'Cijela ciljana teritorija', tone: 'attacker' }
  ].map((marker) => ({ ...marker, label: `${marker.position} km²`, percent: toPercent(marker.position) }));
}

function resolveFrontNarrative(battle) {
  const position = Number(battle.frontPosition);

  if (position > 0) {
    return {
      tone: 'attacker',
      title: `${position} km² privremeno pod kontrolom napadača`,
      detail: `Teritorija države ${battle.defenderStateName} prelazi državi ${battle.attackerStateName} tek po završetku bitke.`
    };
  }

  if (position < 0) {
    return {
      tone: 'defender',
      title: `${Math.abs(position)} km² zaleđa privremeno pod kontrolom odbrane`,
      detail: `Zaleđe države ${battle.attackerStateName} prelazi državi ${battle.defenderStateName} tek po završetku bitke.`
    };
  }

  return {
    tone: 'neutral',
    title: 'Front je na početnoj liniji',
    detail: 'Nijedna strana još nije pomjerila liniju fronta.'
  };
}

function resolveConclusionHint(battle, role) {
  if (battle.status !== 'active') {
    return 'Završena bitka je samo za čitanje.';
  }

  if (role === 'attacker') {
    return battle.canAttackerConclude
      ? `Napadač je zauzeo ${battle.frontPosition} km² od potrebnih ${battle.attackerThreshold} km².`
      : `Potrebno je najmanje ${battle.attackerThreshold} km² zauzete ciljane teritorije, trenutno je front na ${battle.frontPosition} km².`;
  }

  return battle.canDefenderConclude
    ? `Odbrana je u plusu ${Math.abs(battle.frontPosition)} km² u odnosu na početak bitke.`
    : `Odbrana mora biti u plusu bar 1 km², trenutno je front na ${battle.frontPosition} km².`;
}

// Helikopteri oboreni kopnenom vatrom kostaju protivnika dvostruki HELTH (REQ-SW-088).
function countGroundFireHelicopterLosses(casualties = []) {
  return casualties.reduce(
    (totals, casualty) =>
      casualty.category === 'helicopters' && casualty.domain === 'ground'
        ? { ...totals, [casualty.side]: totals[casualty.side] + casualty.lostQuantity }
        : totals,
    { attacker: 0, defender: 0 }
  );
}

export {
  buildBattleCategoryLossRows,
  countGroundFireHelicopterLosses,
  buildFrontMarkers,
  resolveConclusionHint,
  resolveFrontNarrative,
  resolveFrontScalePercent
};
