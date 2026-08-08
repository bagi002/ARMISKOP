const TERRITORY_INCOME_PER_UNIT = 2;

function resolveGrossTerritoryIncome(territoryCount) {
  const normalizedTerritoryCount = Number(territoryCount);

  if (!Number.isFinite(normalizedTerritoryCount) || normalizedTerritoryCount <= 0) {
    return 0;
  }

  return normalizedTerritoryCount * TERRITORY_INCOME_PER_UNIT;
}

function resolvePercentageContribution(grossTerritoryIncome, contributionPercent) {
  const normalizedIncome = Number(grossTerritoryIncome);
  const normalizedPercent = Number(contributionPercent);

  if (
    !Number.isFinite(normalizedIncome)
    || normalizedIncome <= 0
    || !Number.isFinite(normalizedPercent)
    || normalizedPercent <= 0
  ) {
    return 0;
  }

  return (normalizedIncome * normalizedPercent) / 100;
}

export {
  TERRITORY_INCOME_PER_UNIT,
  resolveGrossTerritoryIncome,
  resolvePercentageContribution
};
