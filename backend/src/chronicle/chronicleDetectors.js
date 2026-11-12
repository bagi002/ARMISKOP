import { detectCityChanges } from './chronicleCityDetectors.js';
import { detectMilitaryChanges } from './chronicleMilitaryDetectors.js';
import { detectStateTrends } from './chronicleTrendDetectors.js';

// Detektori promena izmedju snimka prethodnog i tekuceg izdanja hronike (REQ-SW-239, REQ-SW-274).
const RANKING_METRICS = ['budget', 'territory', 'armyPoints', 'population', 'income', 'gdpPerCapita', 'knowledge'];
// Promenljive ekonomske metrike cesto menjaju lidera, pa ne smeju stalno zauzimati naslovnu stranu.
const LEADER_IMPORTANCE = { budget: 50, income: 50, gdpPerCapita: 50, knowledge: 50 };
const POPULATION_THRESHOLDS = [100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000, 25000000, 50000000, 100000000];

function event(turnNumber, type, subject, category, importance, payload) {
  return { key: `${type}:${subject}:${turnNumber}`, type, category, importance, payload };
}

function stateRef(id, state) {
  return { id: Number(id), name: state?.name ?? '' };
}

function rank(states, metric) {
  return Object.entries(states)
    .filter(([, state]) => Number(state[metric]) > 0)
    .sort(([idA, a], [idB, b]) => b[metric] - a[metric] || Number(idA) - Number(idB))
    .map(([id]) => id);
}

function detectRankings(prev, next, turnNumber) {
  const events = [];
  RANKING_METRICS.forEach((metric) => {
    const before = rank(prev.states, metric);
    const after = rank(next.states, metric);
    if (!after.length) return;
    const leader = after[0];
    if (!before[0] || before[0] === leader) return;
    events.push(event(turnNumber, 'leader_change', metric, 'record', LEADER_IMPORTANCE[metric] ?? 70, {
      metric, state: stateRef(leader, next.states[leader]), previous: stateRef(before[0], next.states[before[0]] ?? prev.states[before[0]]),
      value: next.states[leader][metric]
    }));
  });
  return events;
}

function highestCrossed(before, after) {
  const low = Math.min(before, after);
  const high = Math.max(before, after);
  return POPULATION_THRESHOLDS.filter((threshold) => low < threshold && high >= threshold).pop() ?? null;
}

function detectStateChanges(prevState, state, id, turnNumber, world) {
  const events = [];
  const ref = stateRef(id, state);
  const threshold = highestCrossed(prevState.population, state.population);
  if (threshold) {
    events.push(event(turnNumber, 'population_milestone', id, 'economy', 45, {
      state: ref, threshold, direction: state.population >= prevState.population ? 'up' : 'down', value: state.population
    }));
  }
  if (prevState.budget >= 0 && state.budget < 0) {
    events.push(event(turnNumber, 'budget_negative', id, 'economy', 50, { state: ref, previous: prevState.budget, value: state.budget }));
  }
  return [...events, ...detectStateTrends(prevState, state, ref, turnNumber, world)];
}

function detectRecords(prev, next, turnNumber) {
  const events = [];
  const largestId = next.world.largestCityId;
  if (largestId && prev.world.largestCityId && String(largestId) !== String(prev.world.largestCityId)) {
    const city = next.cities[largestId];
    events.push(event(turnNumber, 'largest_city', largestId, 'record', 30, {
      city: { id: Number(largestId), name: city.name }, state: stateRef(city.stateId, { name: next.stateNames[city.stateId] }),
      value: city.population
    }));
  }
  const factory = next.world.maxFactory;
  if (factory && prev.world.maxFactory && factory.level > prev.world.maxFactory.level) {
    events.push(event(turnNumber, 'factory_record', factory.level, 'record', 35, {
      factory: { id: factory.id, name: factory.name }, level: factory.level,
      city: { id: factory.cityId, name: factory.cityName }, state: stateRef(factory.stateId, { name: next.stateNames[factory.stateId] })
    }));
  }
  return [...events, ...detectUnemploymentLeader(prev, next, turnNumber)];
}

function lowestUnemployment(states) {
  return Object.entries(states)
    .filter(([, state]) => state.unemployment !== null && state.unemployment !== undefined && state.population > 0)
    .sort(([idA, a], [idB, b]) => a.unemployment - b.unemployment || Number(idA) - Number(idB))[0] ?? null;
}

function detectUnemploymentLeader(prev, next, turnNumber) {
  const before = lowestUnemployment(prev.states);
  const after = lowestUnemployment(next.states);
  if (!before || !after || before[0] === after[0]) return [];
  return [event(turnNumber, 'unemployment_leader', after[0], 'record', 35, {
    state: stateRef(after[0], after[1]), previous: stateRef(before[0], next.states[before[0]] ?? before[1]),
    value: after[1].unemployment, worldAverage: next.world.unemploymentPercent
  })];
}

// Prvo izdanje nema prethodni snimak, pa nema ni detektovanih promena.
function detectChronicleChanges(prev, next, turnNumber) {
  if (!prev?.states || !next?.states) return [];
  const world = { previousAverage: prev.world?.unemploymentPercent, average: next.world?.unemploymentPercent };
  const stateEvents = Object.entries(next.states)
    .filter(([id]) => prev.states[id])
    .flatMap(([id, state]) => detectStateChanges(prev.states[id], state, id, turnNumber, world));
  return [
    ...detectRankings(prev, next, turnNumber),
    ...stateEvents,
    ...detectCityChanges(prev, next, turnNumber),
    ...detectMilitaryChanges(prev, next, turnNumber),
    ...detectRecords(prev, next, turnNumber)
  ];
}

export { POPULATION_THRESHOLDS, detectChronicleChanges };
