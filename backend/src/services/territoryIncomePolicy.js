const TERRITORY_INCOME_PER_UNIT = 2;

function resolveGrossTerritoryIncome(territoryCount) {
  const normalizedTerritoryCount = Number(territoryCount);

  if (!Number.isFinite(normalizedTerritoryCount) || normalizedTerritoryCount <= 0) {
    return 0;
  }

  return normalizedTerritoryCount * TERRITORY_INCOME_PER_UNIT;
}

function resolvePercentageContribution(grossIncome, contributionPercent) {
  const normalizedIncome = Number(grossIncome);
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

function createIncomeEntry(state) {
  return {
    stateId: state.id,
    isConfederation: state.isConfederation,
    territoryIncome: state.isConfederation ? 0 : resolveGrossTerritoryIncome(state.territories),
    taxIncome: 0,
    factoryIncome: 0,
    diasporaIncome: 0,
    confederationIncome: 0,
    grossIncome: 0
  };
}

// Bruto prihod poteza po drzavi: teritorija (2 x priznati km2) + porez gradova + profit fabrika
// + porez dijaspore (vlada u egzilu, REQ-SW-217).
// Konfederacija nema sopstvenu teritoriju ni gradove; njen prihod su doprinosi clanica,
// racunati kao procenat bruto prihoda clanice u tom potezu.
// states: [{ id, isConfederation, territories }], cityIncomes: [{ stateId, taxIncome, factoryIncome }],
// foreignShares: Map(stateId -> procenat priliva kase Spoljne obaveze; bez unosa 100).
// diasporaIncomes: [{ stateId, amount }], memberships: [{ confederationStateId, memberStateId, contributionPercent }].
function resolveStateTurnIncomes({ states = [], cityIncomes = [], diasporaIncomes = [], memberships = [], foreignShares = new Map() }) {
  const incomes = new Map(states.map((state) => [state.id, createIncomeEntry(state)]));

  cityIncomes.forEach((cityIncome) => {
    const entry = incomes.get(cityIncome.stateId);
    if (!entry || entry.isConfederation) return;
    entry.taxIncome += Number(cityIncome.taxIncome) || 0;
    entry.factoryIncome += Number(cityIncome.factoryIncome) || 0;
  });
  diasporaIncomes.forEach((share) => {
    const entry = incomes.get(share.stateId);
    if (entry && !entry.isConfederation) entry.diasporaIncome += Number(share.amount) || 0;
  });
  incomes.forEach((entry) => {
    entry.grossIncome = entry.territoryIncome + entry.taxIncome + entry.factoryIncome + entry.diasporaIncome;
  });

  const contributions = memberships
    .map((membership) => {
      const member = incomes.get(membership.memberStateId);
      const confederation = incomes.get(membership.confederationStateId);
      if (!member || !confederation || member.isConfederation) return null;
      return {
        memberStateId: membership.memberStateId,
        confederationStateId: membership.confederationStateId,
        // Doprinos je procenat priliva kase Spoljne obaveze (njen procenat bruto prihoda), REQ-SW-739.
        amount: resolvePercentageContribution(
          member.grossIncome * (foreignShares.get(membership.memberStateId) ?? 100) / 100, membership.contributionPercent
        )
      };
    })
    .filter((contribution) => contribution && contribution.amount > 0);

  contributions.forEach((contribution) => {
    const confederation = incomes.get(contribution.confederationStateId);
    confederation.confederationIncome += contribution.amount;
    confederation.grossIncome += contribution.amount;
  });

  return { incomes, contributions };
}

export {
  TERRITORY_INCOME_PER_UNIT,
  resolveGrossTerritoryIncome,
  resolvePercentageContribution,
  resolveStateTurnIncomes
};
