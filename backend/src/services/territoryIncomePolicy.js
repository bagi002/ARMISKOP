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
    developmentIncome: 0,
    diasporaIncome: 0,
    confederationIncome: 0,
    grossIncome: 0,
    gdp: 0
  };
}

// Bruto prihod poteza po drzavi: teritorija (2 x priznati km2) + porez gradova + profit fabrika + razvojne kompanije
// + porez dijaspore (vlada u egzilu, REQ-SW-217).
// Konfederacija nema sopstvenu teritoriju ni gradove; njen prihod su doprinosi clanica,
// racunati kao procenat bruto prihoda clanice u tom potezu.
// gdp je bruto prihod drzave, a kod konfederacije zbir cijelih bruto prihoda clanica, bez obzira na doprinos (REQ-SW-1508).
// states: [{ id, isConfederation, territories }], cityIncomes: [{ stateId, taxIncome, factoryIncome, developmentIncome }],
// diasporaIncomes: [{ stateId, amount }], memberships: [{ confederationStateId, memberStateId, contributionPercent }].
function resolveStateTurnIncomes({ states = [], cityIncomes = [], diasporaIncomes = [], memberships = [] }) {
  const incomes = new Map(states.map((state) => [state.id, createIncomeEntry(state)]));

  cityIncomes.forEach((cityIncome) => {
    const entry = incomes.get(cityIncome.stateId);
    if (!entry || entry.isConfederation) return;
    entry.taxIncome += Number(cityIncome.taxIncome) || 0;
    entry.factoryIncome += Number(cityIncome.factoryIncome) || 0;
    entry.developmentIncome += Number(cityIncome.developmentIncome) || 0;
  });
  diasporaIncomes.forEach((share) => {
    const entry = incomes.get(share.stateId);
    if (entry && !entry.isConfederation) entry.diasporaIncome += Number(share.amount) || 0;
  });
  incomes.forEach((entry) => {
    entry.grossIncome = entry.territoryIncome + entry.taxIncome + entry.factoryIncome + entry.developmentIncome
      + entry.diasporaIncome;
    entry.gdp = entry.grossIncome;
  });
  memberships.forEach((membership) => {
    const member = incomes.get(membership.memberStateId);
    const confederation = incomes.get(membership.confederationStateId);
    if (member && confederation && !member.isConfederation) confederation.gdp += member.grossIncome;
  });

  const contributions = memberships
    .map((membership) => {
      const member = incomes.get(membership.memberStateId);
      const confederation = incomes.get(membership.confederationStateId);
      if (!member || !confederation || member.isConfederation) return null;
      return {
        memberStateId: membership.memberStateId,
        confederationStateId: membership.confederationStateId,
        amount: resolvePercentageContribution(member.grossIncome, membership.contributionPercent)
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
