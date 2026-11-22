// Dopune snimka hronike: nacionalni sastav gradova i istorija koja zavisi od prethodnog snimka (REQ-SW-283).
const RECORD_METRICS = ['budget', 'armyPoints', 'income'];

// Vecinska nacionalnost i broj stanovnika koji nisu titularne nacionalnosti drzave vlasnika. Polje se zove
// majorityNationality, jer je majority u starim izdanjima bio ID drzave (REQ-SW-641).
function attachCityNationalities(cityMap, nationalitiesByCity, nationalityByState = new Map()) {
  Object.entries(cityMap).forEach(([cityId, city]) => {
    const groups = nationalitiesByCity.get(Number(cityId)) ?? [];
    if (!groups.length) return;
    const total = groups.reduce((sum, group) => sum + group.population, 0);
    const majority = [...groups].sort((a, b) => b.population - a.population || a.nationalityId - b.nationalityId)[0];
    city.majorityNationality = majority.nationalityId;
    city.majorityShare = total > 0 ? Math.round((majority.population / total) * 1000) / 10 : null;
    city.foreign = groups.filter((group) => group.nationalityId !== nationalityByState.get(Number(city.stateId))).reduce((sum, group) => sum + group.population, 0);
  });
}

function nextStreak(condition, previousCount) {
  return condition ? (Number(previousCount) || 0) + 1 : 0;
}

function worldMax(states, metric) {
  return Object.values(states).reduce((max, state) => (Number.isFinite(state[metric]) ? Math.max(max, state[metric]) : max), -Infinity);
}

// Serije poteza u minusu i pada prihoda, i najveca vrednost ikad zabelezena u svetu.
function deriveChronicleHistory(snapshot, previous) {
  Object.entries(snapshot.states).forEach(([id, state]) => {
    const before = previous?.states?.[id];
    state.negativeBudgetTurns = nextStreak(state.budget < 0, before?.negativeBudgetTurns);
    const declined = Number.isFinite(before?.income) && Number.isFinite(state.income) && state.income < before.income;
    state.incomeDeclineTurns = nextStreak(declined, before?.incomeDeclineTurns);
  });
  snapshot.world.records = Object.fromEntries(RECORD_METRICS.map((metric) => {
    const current = worldMax(snapshot.states, metric);
    const known = previous?.world?.records?.[metric];
    const best = Math.max(Number.isFinite(known) ? known : -Infinity, current);
    return [metric, Number.isFinite(best) ? best : null];
  }));
  return snapshot;
}

export { attachCityNationalities, deriveChronicleHistory };
