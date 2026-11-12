const OCCUPIED_CITY_INCOME_PENALTY = 0.7;
const OCCUPATION_PENALTY_EXEMPT_SHARE = 0.5;

// Udeo stanovnika nacionalnosti u sastavu grada (Map nationalityStateId -> broj), 0..1.
function resolveNationalShare(composition, nationalityStateId) {
  if (!composition) return 0;
  let total = 0;
  let own = 0;
  for (const [stateId, count] of composition) {
    const value = Math.max(0, Number(count) || 0);
    total += value;
    if (Number(stateId) === Number(nationalityStateId)) own += value;
  }
  return total > 0 ? own / total : 0;
}

// Kazna vazi za okupiran grad osim kada je vise od 50% stanovnika nacionalnosti okupatora.
function isOccupationPenaltyApplied(isOccupied, occupierShare) {
  return Boolean(isOccupied) && !(Number(occupierShare) > OCCUPATION_PENALTY_EXEMPT_SHARE);
}

function resolveOccupiedCityIncome(income, isPenalized) {
  if (!isPenalized) return { ...income, occupationPenalty: 0 };
  const kept = 1 - OCCUPIED_CITY_INCOME_PENALTY;
  return {
    ...income,
    taxIncome: income.taxIncome * kept,
    factoryIncome: income.factoryIncome * kept,
    occupationPenalty: (income.taxIncome + income.factoryIncome) * OCCUPIED_CITY_INCOME_PENALTY
  };
}

export {
  OCCUPATION_PENALTY_EXEMPT_SHARE,
  OCCUPIED_CITY_INCOME_PENALTY,
  isOccupationPenaltyApplied,
  resolveNationalShare,
  resolveOccupiedCityIncome
};
