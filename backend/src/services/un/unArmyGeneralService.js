import { GENERAL_RUN_ORDER, planUnMandateGoals } from '../../../../shared/military/index.js';
import { generalPost } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { replaceArmyGoals } from '../../repositories/general/generalGoalRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { createUnArmy } from '../../repositories/simulationUnBudgetRepository.js';
import { listActiveUnWarMandates } from '../../repositories/simulationUnWarMandateRepository.js';
import { findActivePeacekeepingAuthorization } from '../../repositories/un/unPeacekeepingRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { writeMandateOption } from '../government/mandateWriteService.js';

// UN vojske: uvijek AI general; ciljevi samo iz vazecih mandata rezolucija (REQ-SW-552).
// UN uvijek ima stalni mali sastav (REQ-SW-818, Issue #261): vojska se kreira i u miru.
const RESOLUTION_ACTOR = Object.freeze({ actor: 'gm', playerId: null });
const DEFAULT_UN_ARMY_NAME = 'UN Force';
// Regulisano trosenje UN budzeta (REQ-SW-818): mali udjeli po potezu, sastav raste postepeno.
const UN_GENERAL_PARAMS = Object.freeze({
  'general.buy': { budgetSharePercent: 15, surplusReserveTurns: 20, surplusMaxUnits: 3 },
  'general.recruit': { budgetSharePercent: 10 },
  'general.modernize': { budgetSharePercent: 10 }
});

async function listUnArmies(simulationId) {
  return all(
    `SELECT a.id AS army_id, a.state_id, a.name
     FROM simulation_armies a
     INNER JOIN simulation_states s ON s.id = a.state_id
     WHERE a.simulation_id = ? AND COALESCE(s.is_un_entity, 0) = 1
     ORDER BY a.id ASC;`,
    [simulationId]
  );
}

async function resolveUniqueUnArmyName(simulationId) {
  const rows = await all('SELECT name FROM simulation_armies WHERE simulation_id = ?;', [simulationId]);
  const taken = new Set(rows.map((row) => String(row.name ?? '').trim().toLowerCase()));
  if (!taken.has(DEFAULT_UN_ARMY_NAME.toLowerCase())) return DEFAULT_UN_ARMY_NAME;
  let index = 2;
  while (taken.has(`un force ${index}`)) index += 1;
  return `UN Force ${index}`;
}

// Kreira prvu UN vojsku ako ne postoji (nosilac mandata / mirovnih kontingenata).
async function ensureUnArmyExists(simulationId) {
  const existing = await listUnArmies(simulationId);
  if (existing.length) {
    return { created: false, armyId: Number(existing[0].army_id), name: existing[0].name };
  }
  const name = await resolveUniqueUnArmyName(simulationId);
  await createUnArmy(simulationId, { name });
  const [created] = await listUnArmies(simulationId);
  return {
    created: true,
    armyId: created ? Number(created.army_id) : null,
    name: created?.name ?? name
  };
}

// Mandat ili mirovna misija: UN vojska tada ima i zadatak, ne samo stalni sastav.
async function simulationNeedsUnArmy(simulationId) {
  const mandates = await listActiveUnWarMandates(simulationId);
  if (mandates.length) return true;
  return Boolean(await findActivePeacekeepingAuthorization(simulationId));
}

async function hasUnEntity(simulationId) {
  const [row] = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 1 LIMIT 1;', [simulationId]);
  return Boolean(row);
}

async function enableUnArmyGeneral(simulationId, stateId, armyId, turnNumber) {
  const post = generalPost(armyId);
  await withTransaction(async () => {
    for (const optionKey of GENERAL_RUN_ORDER) {
      await writeMandateOption({
        simulationId,
        stateId,
        post,
        optionKey,
        enabled: true,
        params: UN_GENERAL_PARAMS[optionKey],
        actor: RESOLUTION_ACTOR,
        turnNumber
      });
    }
  });
}

async function syncUnArmyGoals(simulationId, stateId, armyId, turnNumber, plan) {
  await withTransaction(() => replaceArmyGoals({
    simulationId,
    stateId,
    armyId,
    goals: plan.goals,
    turnNumber,
    setBy: 'minister'
  }));
}

// Priprema prije poteza generala: ukljuci AI i uskladi ciljeve sa mandatima.
async function prepareUnArmyGenerals(simulationId) {
  const notes = [];
  if (await hasUnEntity(simulationId)) {
    const ensured = await ensureUnArmyExists(simulationId);
    if (ensured.created) notes.push(`Automatski kreirana UN vojska "${ensured.name}".`);
  }
  const armies = await listUnArmies(simulationId);
  if (!armies.length) return { armies: 0, notes: [...notes, 'Nema UN vojske.'] };
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const mandates = await listActiveUnWarMandates(simulationId);
  const wars = await listActiveWarSides(simulationId);
  const plan = planUnMandateGoals(mandates, wars);
  notes.push(...plan.notes);
  for (const row of armies) {
    const armyId = Number(row.army_id);
    const stateId = Number(row.state_id);
    await enableUnArmyGeneral(simulationId, stateId, armyId, turnNumber);
    await syncUnArmyGoals(simulationId, stateId, armyId, turnNumber, plan);
    notes.push(`${row.name}: AI general; ciljevi iz mandata (${plan.goals.filter((goal) => goal.kind === 'attack_state').length} napada); u miru tampon na žarištima.`);
  }
  return { armies: armies.length, enemyIds: plan.enemyIds, notes };
}

export { ensureUnArmyExists, listUnArmies, prepareUnArmyGenerals, simulationNeedsUnArmy, UN_GENERAL_PARAMS };
