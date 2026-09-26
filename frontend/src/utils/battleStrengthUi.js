const sideLabels = { attacker: 'Napad', defender: 'Odbrana' };

function formatShare(share) {
  return `${Math.round(Number(share) * 100)}%`;
}

function formatRatio(strongerValue, weakerValue) {
  if (weakerValue <= 0) {
    return null;
  }

  return `${(strongerValue / weakerValue).toFixed(1).replace('.', ',')}x`;
}

// Citljiva presuda za jedan domen ("na kopnu", "u vazduhu", "u prodoru") na osnovu efektivnih fondova.
function resolveDomainVerdict(attackerValue, defenderValue, leader, domainLabel) {
  if (leader === 'none') {
    return `Nijedna strana nema snage ${domainLabel}.`;
  }

  if (leader === 'even') {
    return `Snage su priblizno izjednacene ${domainLabel}.`;
  }

  const strongerValue = leader === 'attacker' ? attackerValue : defenderValue;
  const weakerValue = leader === 'attacker' ? defenderValue : attackerValue;
  const ratio = formatRatio(strongerValue, weakerValue);

  return ratio
    ? `${sideLabels[leader]} nadjacava ${domainLabel} ${ratio}.`
    : `Samo ${sideLabels[leader].toLowerCase()} ima snage ${domainLabel}.`;
}

function resolveFrontEstimate(estimatedFrontShift) {
  if (estimatedFrontShift === null || estimatedFrontShift === undefined) {
    return null;
  }

  if (estimatedFrontShift === 0) {
    return 'Procena sledeceg kruga: front ostaje na mestu.';
  }

  const direction = estimatedFrontShift > 0 ? 'napad napreduje' : 'odbrana potiskuje napad';
  return `Procena sledeceg kruga: ${direction} za oko ${Math.abs(estimatedFrontShift).toLocaleString('sr-RS')} km2.`;
}

// Odnos dve vrednosti u celim procentima koji uvek daju zbir 100; null kada nijedna strana nema vrednost.
function resolveSharePercents(attackerValue, defenderValue) {
  const attacker = Math.max(0, Number(attackerValue) || 0);
  const defender = Math.max(0, Number(defenderValue) || 0);
  const total = attacker + defender;

  if (total === 0) {
    return null;
  }

  const attackerPercent = Math.round((attacker * 100) / total);
  return { attacker: attackerPercent, defender: 100 - attackerPercent };
}

const strengthMetrics = [
  { key: 'attack', label: 'ATK' },
  { key: 'defense', label: 'DEF' },
  { key: 'health', label: 'HELTH' },
  { key: 'fund', label: 'Efektivni fond' }
];

function buildStrengthMetricRows(domainComparison) {
  return strengthMetrics.map(({ key, label }) => {
    const attacker = Number(domainComparison.attacker[key] ?? 0);
    const defender = Number(domainComparison.defender[key] ?? 0);

    return { key, label, attacker, defender, shares: resolveSharePercents(attacker, defender) };
  });
}

function formatShareRatio(shares) {
  return shares ? `${shares.attacker}% : ${shares.defender}%` : '-';
}

const rebalancedRulesetLabels = {
  'battle-v2': 'Rebalansirani obračun (tempo v2)',
  'battle-v3': 'Rebalansirani obračun (bez srece)',
  'battle-v4': 'Rebalansirani obračun sa srecom'
};

function formatFortuneFactor(factor) {
  const value = Number(factor);

  if (!Number.isFinite(value)) {
    return '-';
  }

  const percent = Math.round((value - 1) * 100);
  return percent > 0 ? `+${percent}%` : `${percent}%`;
}

function isRebalancedRuleset(version) {
  return Boolean(rebalancedRulesetLabels[version]);
}

function resolveRulesetLabel(version) {
  return rebalancedRulesetLabels[version] ?? 'Istorijski obračun';
}

export {
  buildStrengthMetricRows,
  formatFortuneFactor,
  isRebalancedRuleset,
  resolveRulesetLabel,
  formatShare,
  formatShareRatio,
  resolveDomainVerdict,
  resolveFrontEstimate,
  resolveSharePercents
};
