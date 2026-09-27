// Grad koji napadac drzi tokom rata (okupiran) daje napadacu samo deo prihoda: porez stanovnistva i
// profit fabrika umanjeni su za kaznu okupacije. Branilac od tog grada nema prihod dok ga ne povrati.
const OCCUPIED_CITY_INCOME_PENALTY = 0.7;

function resolveOccupiedCityIncome(income, isOccupied) {
  if (!isOccupied) return { ...income, occupationPenalty: 0 };
  const kept = 1 - OCCUPIED_CITY_INCOME_PENALTY;
  return {
    ...income,
    taxIncome: income.taxIncome * kept,
    factoryIncome: income.factoryIncome * kept,
    occupationPenalty: (income.taxIncome + income.factoryIncome) * OCCUPIED_CITY_INCOME_PENALTY
  };
}

export { OCCUPIED_CITY_INCOME_PENALTY, resolveOccupiedCityIncome };
