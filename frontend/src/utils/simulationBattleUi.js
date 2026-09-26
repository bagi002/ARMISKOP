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
    { key: 'backline', position: -backlineTerritory, caption: 'Celo zaledje izgubljeno', tone: 'defender' },
    { key: 'origin', position: 0, caption: 'Pocetna linija', tone: 'neutral' },
    { key: 'threshold', position: attackerThreshold, caption: 'Prag napadaca (50%)', tone: 'attacker' },
    { key: 'target', position: targetTerritory, caption: 'Cela ciljana teritorija', tone: 'attacker' }
  ].map((marker) => ({ ...marker, label: `${marker.position} km2`, percent: toPercent(marker.position) }));
}

function resolveFrontNarrative(battle) {
  const position = Number(battle.frontPosition);

  if (position > 0) {
    return {
      tone: 'attacker',
      title: `${position} km2 privremeno pod kontrolom napadaca`,
      detail: `Teritorija drzave ${battle.defenderStateName} prelazi drzavi ${battle.attackerStateName} tek po zavrsetku bitke.`
    };
  }

  if (position < 0) {
    return {
      tone: 'defender',
      title: `${Math.abs(position)} km2 zaledja privremeno pod kontrolom odbrane`,
      detail: `Zaledje drzave ${battle.attackerStateName} prelazi drzavi ${battle.defenderStateName} tek po zavrsetku bitke.`
    };
  }

  return {
    tone: 'neutral',
    title: 'Front je na pocetnoj liniji',
    detail: 'Nijedna strana jos nije pomerila liniju fronta.'
  };
}

function resolveConclusionHint(battle, role) {
  if (battle.status !== 'active') {
    return 'Zavrsena bitka je samo za citanje.';
  }

  if (role === 'attacker') {
    return battle.canAttackerConclude
      ? `Napadac je zauzeo ${battle.frontPosition} km2 od potrebnih ${battle.attackerThreshold} km2.`
      : `Potrebno je najmanje ${battle.attackerThreshold} km2 zauzete ciljane teritorije, trenutno je front na ${battle.frontPosition} km2.`;
  }

  return battle.canDefenderConclude
    ? `Odbrana je u plusu ${Math.abs(battle.frontPosition)} km2 u odnosu na pocetak bitke.`
    : `Odbrana mora biti u plusu bar 1 km2, trenutno je front na ${battle.frontPosition} km2.`;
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
