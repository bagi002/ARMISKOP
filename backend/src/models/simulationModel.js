function calculateStatePoints(budgetEur, territoryKm2) {
  return 0;
}

function normalizeStateRow(row) {
  const budgetEur = Number(row.starting_budget);
  const territoryKm2 = Number(row.territories);
  const points = calculateStatePoints(budgetEur, territoryKm2);
  const isConfederation = Boolean(Number(row.is_confederation ?? 0));

  return {
    id: row.id,
    name: row.name,
    startingBudgetEur: budgetEur,
    territoryKm2,
    points,
    startingBudget: budgetEur,
    territories: territoryKm2,
    isConfederation,
    type: isConfederation ? 'confederation' : 'standard',
    confederationId: null,
    confederationName: null,
    contributionPercent: null,
    allianceLabel: null,
    armoredVehicleCount: 0,
    artilleryCount: 0,
    tankCount: 0,
    pvoCount: 0,
    helicopterCount: 0,
    airplaneCount: 0,
    memberCount: 0,
    memberStates: []
  };
}

function enrichStatesWithConfederations(states, membershipRows = []) {
  const stateById = new Map(states.map((state) => [state.id, state]));
  const membersByConfederationId = new Map();
  const confederationByMemberId = new Map();

  for (const membership of membershipRows) {
    const confederationStateId = Number(membership.confederation_state_id);
    const memberStateId = Number(membership.member_state_id);
    const contributionPercent = Number(membership.contribution_percent);

    if (!membersByConfederationId.has(confederationStateId)) {
      membersByConfederationId.set(confederationStateId, []);
    }

    membersByConfederationId.get(confederationStateId).push({
      id: memberStateId,
      name: membership.member_name,
      contributionPercent
    });

    confederationByMemberId.set(memberStateId, {
      confederationId: confederationStateId,
      contributionPercent
    });
  }

  return states.map((state) => {
    if (state.isConfederation) {
      const memberStates = (membersByConfederationId.get(state.id) ?? []).sort((left, right) =>
        left.name.localeCompare(right.name, 'sr')
      );

      const territoryKm2 = memberStates.reduce((total, member) => {
        return total + (stateById.get(member.id)?.territoryKm2 ?? 0);
      }, 0);

      const pointsFromMembers = memberStates.reduce((total, member) => {
        return total + (stateById.get(member.id)?.points ?? 0);
      }, 0);

      return {
        ...state,
        territoryKm2,
        territories: territoryKm2,
        points: pointsFromMembers + state.points,
        memberCount: memberStates.length,
        memberStates
      };
    }

    const membership = confederationByMemberId.get(state.id);

    if (!membership) {
      return state;
    }

    return {
      ...state,
      confederationId: membership.confederationId,
      confederationName: stateById.get(membership.confederationId)?.name ?? null,
      contributionPercent: membership.contributionPercent
    };
  });
}

function normalizeSimulationRow(row, states = [], marketWeapons = []) {
  const stateCount = row.state_count !== undefined ? Number(row.state_count) : states.length;
  const armyCount = Number(row.army_count ?? 0);
  const normalizedArmyCount = Number.isInteger(armyCount) && armyCount >= 0 ? armyCount : 0;
  const currentYear = Number(row.current_year ?? row.start_year);
  const normalizedCurrentYear = Number.isInteger(currentYear) ? currentYear : Number(row.start_year);
  const currentMonth = Number(row.current_month ?? 1);
  const normalizedCurrentMonth = Number.isInteger(currentMonth) && currentMonth >= 1 && currentMonth <= 12 ? currentMonth : 1;

  return {
    id: row.id,
    name: row.name,
    startYear: Number(row.start_year),
    currentYear: normalizedCurrentYear,
    currentMonth: normalizedCurrentMonth,
    armyCount: normalizedArmyCount,
    createdAt: row.created_at,
    stateCount,
    states,
    marketWeapons
  };
}

export { calculateStatePoints, enrichStatesWithConfederations, normalizeSimulationRow, normalizeStateRow };
