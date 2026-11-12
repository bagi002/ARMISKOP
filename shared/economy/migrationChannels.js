import { allocateOccupationExodus } from './occupationMigrationPolicy.js';
import { allocateStateMigrations } from './migrationPolicy.js';
import { planWarMigration } from './warMigrationPolicy.js';
import { planWorldMigration } from './worldMigrationPolicy.js';

// Pretvara tokove po gradu ({ emigrants, immigrants }) u grupe kanala, da bi selidba sacuvala nacionalnost (REQ-SW-209).
function groupFlows(flows, sourceKeyOf, destinationKeyOf) {
  const groups = new Map();
  const groupFor = (key) => {
    if (!groups.has(key)) groups.set(key, { sources: [], destinations: [] });
    return groups.get(key);
  };
  flows.forEach((flow, index) => {
    if (flow.emigrants > 0) groupFor(sourceKeyOf(index)).sources.push({ index, count: flow.emigrants });
    if (flow.immigrants > 0) groupFor(destinationKeyOf(index)).destinations.push({ index, weight: flow.immigrants });
  });
  return [...groups.values()];
}

// Kanali poteza redom: unutar drzave (REQ-SW-123), iz okupacije (REQ-SW-131), svetska selidba (REQ-SW-210),
// ratna selidba (REQ-SW-304).
// cities: [{ stateId, population, unemployed, isOccupied, homeStateId, income, warStatus, homeWarStatus }]
// - stanje pre promena poteza.
function buildMigrationChannels(cities) {
  const stateKey = (index) => Number(cities[index].stateId);
  const homeKey = (index) => Number(cities[index].homeStateId);
  const world = planWorldMigration(cities);
  return {
    worldAveragePercent: world.averagePercent,
    channels: [
      groupFlows(allocateStateMigrations(cities), stateKey, stateKey),
      groupFlows(allocateOccupationExodus(cities), homeKey, stateKey),
      world.groups,
      planWarMigration(cities)
    ]
  };
}

export { buildMigrationChannels, groupFlows };
