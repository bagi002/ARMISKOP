import { all } from '../config/database.js';
import { resolveGovernmentBonuses } from '../../../shared/government/index.js';
import { listSimulationGovernmentPosts, listStateGovernmentPosts } from './simulationGovernmentRepository.js';
import { cachedTurnLoad } from '../config/turnReadCache.js';

const EMPTY_BONUSES = Object.freeze({});

async function findStateSimulationTurn(stateId) {
  const [row] = await all(
    `SELECT s.simulation_id AS simulation_id, sim.turn_number AS turn_number
     FROM simulation_states s INNER JOIN simulations sim ON sim.id = s.simulation_id
     WHERE s.id = ?;`,
    [stateId]
  );
  return row ? { simulationId: Number(row.simulation_id), turnNumber: Number(row.turn_number ?? 0) } : null;
}

async function findSimulationTurn(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Number(row?.turn_number ?? 0);
}

// Bonusi vlade svih drzava simulacije (REQ-SW-308): Map(stateId -> { [bonusKey]: vrednost }).
function loadSimulationGovernmentBonuses(simulationId) {
  return cachedTurnLoad(`governmentBonuses:${simulationId}`, () => readSimulationGovernmentBonuses(simulationId));
}

async function readSimulationGovernmentBonuses(simulationId) {
  const turnNumber = await findSimulationTurn(simulationId);
  const postsByState = new Map();
  for (const post of await listSimulationGovernmentPosts(simulationId)) {
    if (!postsByState.has(post.stateId)) postsByState.set(post.stateId, []);
    postsByState.get(post.stateId).push(post);
  }
  const bonuses = new Map();
  postsByState.forEach((posts, stateId) => bonuses.set(stateId, resolveGovernmentBonuses(posts, turnNumber).bonuses));
  return bonuses;
}

async function loadStateGovernment(stateId) {
  const header = await findStateSimulationTurn(stateId);
  const posts = header ? await listStateGovernmentPosts(stateId) : [];
  return { turnNumber: header?.turnNumber ?? 0, posts, ...resolveGovernmentBonuses(posts, header?.turnNumber ?? 0) };
}

async function loadStateGovernmentBonuses(stateId) {
  if (stateId === null || stateId === undefined) return EMPTY_BONUSES;
  return cachedTurnLoad(`stateGovernmentBonuses:${Number(stateId)}`, async () => (await loadStateGovernment(Number(stateId))).bonuses);
}

function bonusesOf(bonusMap, stateId) {
  return bonusMap?.get(Number(stateId)) ?? EMPTY_BONUSES;
}

async function loadArmyGovernmentBonuses(armyId) {
  const [row] = await all('SELECT state_id FROM simulation_armies WHERE id = ?;', [armyId]);
  return row ? loadStateGovernmentBonuses(row.state_id) : EMPTY_BONUSES;
}

async function loadGroupGovernmentBonuses(groupId) {
  const [row] = await all('SELECT army_id FROM simulation_army_groups WHERE id = ?;', [groupId]);
  return row ? loadArmyGovernmentBonuses(row.army_id) : EMPTY_BONUSES;
}

export {
  bonusesOf,
  loadArmyGovernmentBonuses,
  loadGroupGovernmentBonuses,
  loadSimulationGovernmentBonuses,
  loadStateGovernment,
  loadStateGovernmentBonuses
};
