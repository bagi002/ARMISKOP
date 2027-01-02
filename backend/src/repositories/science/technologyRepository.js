import { all, run } from '../../config/database.js';
import { resolvePointsForLevel, resolveTechnologyFactor } from '../../../../shared/science/index.js';
import { loadConfederationOfMembers } from '../confederationMembershipRepository.js';

// Tehnologija države (REQ-SW-1614). Vlasnik je konfederacija za sebe i članice, inače sama država.
async function loadTechnologyOwners(simulationId) {
  const confederationOf = await loadConfederationOfMembers(simulationId);
  return (stateId) => confederationOf.get(Number(stateId)) ?? Number(stateId);
}

// Map(ownerId -> { grana: { points, level } }).
async function loadTechnology(simulationId) {
  const rows = await all('SELECT state_id, branch, points, level FROM simulation_technology WHERE simulation_id = ?;', [simulationId]);
  const byOwner = new Map();
  rows.forEach((row) => {
    const ownerId = Number(row.state_id);
    if (!byOwner.has(ownerId)) byOwner.set(ownerId, {});
    byOwner.get(ownerId)[row.branch] = { points: Number(row.points), level: Number(row.level) };
  });
  return byOwner;
}

async function saveTechnology(simulationId, ownerId, branch, { points, level }) {
  await run(
    `INSERT INTO simulation_technology (simulation_id, state_id, branch, points, level) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (simulation_id, state_id, branch) DO UPDATE SET points = excluded.points, level = excluded.level;`,
    [simulationId, ownerId, branch, points, level]
  );
}

// Jedino mjesto za prenos nivoa među državama (#1183: ulazak, izlazak i raspad): prenosi se nivo svake grane,
// a poeni se računaju iznova za stanovništvo primaoca.
async function transferTechnologyLevels(simulationId, levels, toOwnerId, population) {
  for (const [branch, { level }] of Object.entries(levels ?? {})) {
    await saveTechnology(simulationId, toOwnerId, branch, { points: resolvePointsForLevel(level, population), level });
  }
}

// Množilac industrije po fabrici: nivo vlasnika tehnologije države koja drži grad fabrike.
const INDUSTRY_LEVEL_SQL = `
  SELECT f.id AS factory_id, t.level
  FROM simulation_factories f
  INNER JOIN simulation_cities c ON c.id = f.city_id
  LEFT JOIN simulation_confederation_members link ON link.simulation_id = f.simulation_id AND link.member_state_id = c.state_id
  INNER JOIN simulation_technology t ON t.simulation_id = f.simulation_id
    AND t.state_id = COALESCE(link.confederation_state_id, c.state_id) AND t.branch = 'industry'
`;

async function attachFactoryTechnology(factories, where, value) {
  const rows = await all(`${INDUSTRY_LEVEL_SQL} WHERE ${where === 'city' ? 'f.city_id' : 'f.simulation_id'} = ?;`, [value]);
  const levels = new Map(rows.map((row) => [Number(row.factory_id), Number(row.level)]));
  return factories.map((factory) => ({ ...factory, technologyFactor: resolveTechnologyFactor('industry', levels.get(factory.id) ?? 0) }));
}

export { attachFactoryTechnology, loadTechnology, loadTechnologyOwners, saveTechnology, transferTechnologyLevels };
