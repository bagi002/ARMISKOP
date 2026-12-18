import { transferSimulationArmyGroupToArmy } from '../../repositories/simulationArmyCrossGroupTransferRepository.js';
import { all } from '../../config/database.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import {
  findActiveContingentByGroup,
  findActivePeacekeepingAuthorization,
  insertPeacekeepingContingent,
  listActiveContingentsForResolution,
  listExpiredActiveContingents,
  markContingentStatus,
  readPeacekeepingSnapshot
} from '../../repositories/un/unPeacekeepingRepository.js';
import { ensureActiveUnMember } from '../../repositories/simulationUnSharedRepository.js';
import { ensureUnArmyExists, listUnArmies } from './unArmyGeneralService.js';

function conflict(message, code) {
  const error = new Error(message);
  error.code = code;
  error.status = 409;
  return error;
}

async function ensureContributorBattalion(simulationId, contributorStateId, armyId, groupId) {
  const [army] = await all(
    `
      SELECT a.id, a.state_id, a.is_allied_deployment, COALESCE(s.is_un_entity, 0) AS is_un
      FROM simulation_armies a
      JOIN simulation_states s ON s.id = a.state_id
      WHERE a.simulation_id = ? AND a.id = ?;
    `,
    [simulationId, armyId]
  );
  if (!army) throw conflict('Vojska nije pronadjena.', 'army_missing');
  if (Number(army.state_id) !== Number(contributorStateId)) {
    throw conflict('Vojska ne pripada izabranoj drzavi.', 'army_wrong_state');
  }
  if (Number(army.is_allied_deployment) === 1) throw conflict('Jedinica koju je poslao saveznik ne ide u mirovnu misiju.', 'allied_deployment_locked');
  if (Number(army.is_un) === 1) throw conflict('UN vojska ne salje kontingent samoj sebi.', 'un_self');

  const [group] = await all(
    `
      SELECT id, army_id, group_type, is_default, name
      FROM simulation_army_groups
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, groupId]
  );
  if (!group) throw conflict('Jedinica nije pronadjena.', 'group_missing');
  if (Number(group.army_id) !== Number(armyId)) throw conflict('Jedinica ne pripada toj vojsci.', 'group_wrong_army');
  if (group.group_type !== 'unit') throw conflict('U mirovnu misiju ide bataljon (unit), ne holding.', 'not_battalion');
  if (Number(group.is_default) === 1) throw conflict('Default Rezerva ne moze u mirovnu misiju.', 'default_reserve');
  if (await findActiveContingentByGroup(simulationId, groupId)) {
    throw conflict('Ta jedinica je vec u aktivnoj mirovnoj misiji.', 'already_on_mission');
  }
  return { army, group };
}

async function ensureUnTargetArmy(simulationId, unArmyId) {
  // Mirovna misija automatski otvara UN vojsku ako jos ne postoji (REQ-SW-558).
  await ensureUnArmyExists(simulationId);
  const armies = await listUnArmies(simulationId);
  if (!armies.length) throw conflict('UN nema vojsku; prvo kreiraj UN vojsku.', 'un_army_missing');
  const mapped = armies.map((row) => ({ id: Number(row.army_id), stateId: Number(row.state_id), name: row.name }));
  const target = unArmyId
    ? mapped.find((army) => army.id === Number(unArmyId))
    : mapped[0];
  if (!target) throw conflict('Ciljna UN vojska nije pronadjena.', 'un_army_missing');
  return target;
}

// Clanica salje bataljon pod UN komandu dok traje ovlascenje rezolucije (REQ-SW-554).
async function contributePeacekeepingBattalion(simulationId, payload = {}) {
  const contributorStateId = Number(payload.contributorStateId);
  const armyId = Number(payload.armyId);
  const groupId = Number(payload.groupId);
  if (![contributorStateId, armyId, groupId].every((id) => Number.isInteger(id) && id > 0)) {
    throw conflict('Drzava, vojska i bataljon su obavezni.', 'invalid_payload');
  }

  await ensureActiveUnMember(simulationId, contributorStateId, 'Samo aktivna clanica UN moze slati snage u mirovnu misiju.');
  const resolutionId = payload.resolutionId == null ? null : Number(payload.resolutionId);
  if (resolutionId !== null && !(Number.isInteger(resolutionId) && resolutionId > 0)) {
    throw conflict('Izaberi važeću rezoluciju o mirovnoj misiji.', 'invalid_payload');
  }
  const auth = await findActivePeacekeepingAuthorization(simulationId, resolutionId);
  if (!auth) throw conflict('Izabrana mirovna misija nema važeće ovlašćenje.', 'peacekeeping_unauthorized');

  await ensureContributorBattalion(simulationId, contributorStateId, armyId, groupId);
  const unArmy = await ensureUnTargetArmy(simulationId, payload.unArmyId);
  const turn = await findSimulationTurnNumber(simulationId);

  await transferSimulationArmyGroupToArmy(simulationId, armyId, groupId, {
    targetArmyId: unArmy.id,
    targetParentGroupId: null
  });

  const contingentId = await insertPeacekeepingContingent(simulationId, {
    resolutionId: auth.resolutionId,
    contributorStateId,
    sourceArmyId: armyId,
    groupId,
    unArmyId: unArmy.id,
    startTurn: turn,
    returnTurn: turn + auth.durationTurns
  });

  return {
    contingentId,
    resolutionId: auth.resolutionId,
    resolutionNumber: auth.resolutionNumber,
    durationTurns: auth.durationTurns,
    returnTurn: turn + auth.durationTurns,
    unArmyId: unArmy.id,
    groupId
  };
}

async function returnContingent(simulationId, contingent) {
  const [group] = await all(
    'SELECT id, army_id FROM simulation_army_groups WHERE simulation_id = ? AND id = ?;',
    [simulationId, contingent.groupId]
  );
  if (!group) {
    await markContingentStatus(simulationId, contingent.id, 'lost');
    return { id: contingent.id, status: 'lost' };
  }
  const [sourceArmy] = await all(
    'SELECT id FROM simulation_armies WHERE simulation_id = ? AND id = ?;',
    [simulationId, contingent.sourceArmyId]
  );
  if (!sourceArmy) {
    await markContingentStatus(simulationId, contingent.id, 'lost');
    return { id: contingent.id, status: 'lost' };
  }
  if (Number(group.army_id) === Number(contingent.sourceArmyId)) {
    await markContingentStatus(simulationId, contingent.id, 'returned');
    return { id: contingent.id, status: 'returned' };
  }
  try {
    await transferSimulationArmyGroupToArmy(simulationId, Number(group.army_id), contingent.groupId, {
      targetArmyId: contingent.sourceArmyId,
      targetParentGroupId: null
    });
    await markContingentStatus(simulationId, contingent.id, 'returned');
    return { id: contingent.id, status: 'returned' };
  } catch {
    await markContingentStatus(simulationId, contingent.id, 'lost');
    return { id: contingent.id, status: 'lost' };
  }
}

async function returnExpiredPeacekeepingContingents(simulationId) {
  const turn = await findSimulationTurnNumber(simulationId);
  const expired = await listExpiredActiveContingents(simulationId, turn);
  const results = [];
  for (const contingent of expired) results.push(await returnContingent(simulationId, contingent));
  return results;
}

async function returnContingentsForRevokedResolution(simulationId, resolutionId) {
  const active = await listActiveContingentsForResolution(simulationId, resolutionId);
  const results = [];
  for (const contingent of active) results.push(await returnContingent(simulationId, contingent));
  return results;
}

export {
  contributePeacekeepingBattalion,
  readPeacekeepingSnapshot,
  returnContingentsForRevokedResolution,
  returnExpiredPeacekeepingContingents
};
