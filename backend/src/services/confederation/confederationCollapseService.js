import { all, run } from '../../config/database.js';
import {
  SINGLETON_COLLAPSE_DELAY_TURNS,
  clearCollapseSchedule,
  findCollapseSchedule,
  listDueCollapseSchedules,
  upsertCollapseSchedule
} from '../../repositories/confederation/confederationCollapseScheduleRepository.js';
import { retargetSecessionPassages } from '../../repositories/confederation/secessionPassageExpiryRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { syncTechnologyOwnership } from '../../repositories/science/technologyOwnershipRepository.js';
import { mergeStates } from '../../repositories/unification/stateMergeRepository.js';
import { loadMergeParty, playerLeadsAnotherState, transferUnSeat } from './confederationMergeParties.js';
import { offerDissolutionChoice } from './dissolutionChoiceService.js';

async function listMemberIds(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT member_state_id AS id FROM simulation_confederation_members
      WHERE simulation_id = ? AND confederation_state_id = ?
      ORDER BY member_state_id ASC;`,
    [simulationId, confederationStateId]
  );
  return rows.map((row) => Number(row.id));
}

async function isConfederationAtWar(simulationId, confederationStateId) {
  const [row] = await all(
    `SELECT w.id
       FROM simulation_wars w
       INNER JOIN simulation_war_participants p ON p.war_id = w.id
      WHERE w.simulation_id = ? AND w.status = 'active'
        AND p.state_id = ? AND p.status = 'active'
      LIMIT 1;`,
    [simulationId, confederationStateId]
  );
  return Boolean(row);
}

async function hasOpenIndependenceCrisis(simulationId, confederationStateId) {
  const [row] = await all(
    `SELECT id FROM simulation_independence_crises
      WHERE simulation_id = ? AND confederation_state_id = ? AND status = 'awaiting_response'
      LIMIT 1;`,
    [simulationId, confederationStateId]
  );
  return Boolean(row);
}

// Zakazi raspad: 5 poteza mira sa tacno jednom clanicom. U ratu se ne zakazuje (REQ-SW-667).
async function scheduleConfederationCollapseIfSingleton(simulationId, confederationStateId) {
  const memberIds = await listMemberIds(simulationId, confederationStateId);
  if (memberIds.length !== 1) {
    await clearCollapseSchedule(simulationId, confederationStateId);
    return null;
  }
  if (await hasOpenIndependenceCrisis(simulationId, confederationStateId)) {
    await clearCollapseSchedule(simulationId, confederationStateId);
    return { scheduled: false, reason: 'awaiting_independence_response' };
  }
  if (await isConfederationAtWar(simulationId, confederationStateId)) {
    await clearCollapseSchedule(simulationId, confederationStateId);
    return { scheduled: false, reason: 'at_war' };
  }

  const turnNumber = await findSimulationTurnNumber(simulationId);
  const existing = await findCollapseSchedule(simulationId, confederationStateId);
  // Ne pomjeri rok ako vec postoji — inace bi svaki potez resetovao +5.
  if (existing) {
    return {
      scheduled: true,
      already: true,
      collapseTurn: existing.collapseTurn,
      successorId: memberIds[0]
    };
  }

  const collapseTurn = turnNumber + SINGLETON_COLLAPSE_DELAY_TURNS;
  await upsertCollapseSchedule(simulationId, confederationStateId, collapseTurn, turnNumber);
  return {
    scheduled: true,
    collapseTurn,
    successorId: memberIds[0],
    delayTurns: SINGLETON_COLLAPSE_DELAY_TURNS
  };
}

// Ostatak KF (novac, dugovi, vojske, teritorija, ugovori, UN, sjediste igraca) prelazi na nasljednicu, a KF prestaje.
// Zajednicko za raspad na jednu clanicu i mirno raspustanje (REQ-SW-947).
async function mergeConfederationIntoMember(simulationId, confederationStateId, survivorId, { negotiated = false } = {}) {
  const host = await loadMergeParty(simulationId, survivorId);
  const absorbed = await loadMergeParty(simulationId, confederationStateId);
  if (!host || !absorbed?.isConfederation) return null;
  // Igrac KF koji vec vodi neku drzavu ne preuzima i nasljednicu.
  if (negotiated && absorbed.playerId != null && await playerLeadsAnotherState(simulationId, absorbed)) absorbed.playerId = null;
  const kfPlayerId = absorbed.playerId;
  const memberIds = negotiated ? await listMemberIds(simulationId, confederationStateId) : [];

  const turnNumber = await findSimulationTurnNumber(simulationId);
  await transferUnSeat(simulationId, absorbed.id, host.id);

  if (absorbed.playerId != null && host.playerId == null) {
    await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [absorbed.playerId, host.id]);
    host.playerId = absorbed.playerId;
  }

  // Stanje prije raspada (REQ-SW-1683); prenos se obračunava kad gradovi pređu na nasljednicu.
  await syncTechnologyOwnership(simulationId);
  await run(
    'DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [simulationId, confederationStateId]
  );
  await clearCollapseSchedule(simulationId, confederationStateId);
  if (negotiated) await retargetSecessionPassages(simulationId, absorbed.id, host.id);
  await mergeStates(simulationId, { host, absorbed, turn: turnNumber });
  await syncTechnologyOwnership(simulationId);
  // Mirno raspuštanje: igrač KF jednom bira bivšu republiku i ne ostaje bez države (REQ-SW-1319).
  if (negotiated) {
    await offerDissolutionChoice(simulationId, { playerId: kfPlayerId, confederationName: absorbed.name, memberIds, turn: turnNumber });
  }

  return {
    collapsed: true,
    confederationId: absorbed.id,
    confederationName: absorbed.name,
    successorId: host.id,
    successorName: host.name
  };
}

// Izvrsi raspad KF u preostalu clanicu.
async function collapseConfederationIfSingleton(simulationId, confederationStateId) {
  const memberIds = await listMemberIds(simulationId, confederationStateId);
  if (memberIds.length !== 1) {
    await clearCollapseSchedule(simulationId, confederationStateId);
    return null;
  }
  if (await isConfederationAtWar(simulationId, confederationStateId)) {
    await clearCollapseSchedule(simulationId, confederationStateId);
    return null;
  }
  if (await hasOpenIndependenceCrisis(simulationId, confederationStateId)) {
    return null;
  }
  const result = await mergeConfederationIntoMember(simulationId, confederationStateId, memberIds[0]);
  if (!result) await clearCollapseSchedule(simulationId, confederationStateId);
  return result;
}

async function processDueConfederationCollapses(simulationId, turnNumber) {
  const due = await listDueCollapseSchedules(simulationId, turnNumber);
  const results = [];
  for (const entry of due) {
    if (await isConfederationAtWar(simulationId, entry.confederationStateId)) {
      await clearCollapseSchedule(simulationId, entry.confederationStateId);
      continue;
    }
    const result = await collapseConfederationIfSingleton(simulationId, entry.confederationStateId);
    if (result) results.push(result);
  }
  return results;
}

export {
  SINGLETON_COLLAPSE_DELAY_TURNS,
  collapseConfederationIfSingleton,
  hasOpenIndependenceCrisis,
  isConfederationAtWar,
  mergeConfederationIntoMember,
  processDueConfederationCollapses,
  scheduleConfederationCollapseIfSingleton
};
