import { all, run } from '../../config/database.js';
import { ensureNotEngaged } from '../general/generalUnitMergeRepository.js';
import { applyArmyGroupNaming } from '../simulationArmyGroupNamingRepository.js';
import { demobilizeGroupPersonnel } from '../simulationArmyGroupStaffingRepository.js';
import { moveGroupToReserve } from '../simulationArmyExcessRepository.js';
import { listArmyGroupRows } from '../simulationArmyStructureShared.js';
import { withTransaction } from '../simulationWarWriteHelpers.js';

// Rasformiranje jedinice u reformi (REQ-SW-1532): naoružanje ide u Rezervu vojske, ljudi se demobilišu, jedinica se briše.
async function disbandArmyUnit(simulationId, armyId, groupId) {
  const row = (await listArmyGroupRows(simulationId, armyId)).find((entry) => Number(entry.id) === Number(groupId));
  if (!row || row.group_type !== 'unit' || Number(row.is_default) === 1) throw new Error('Jedinica više ne postoji.');
  await ensureNotEngaged([Number(groupId)]);
  await withTransaction(async () => {
    await moveGroupToReserve(simulationId, armyId, Number(groupId));
    await demobilizeGroupPersonnel(simulationId, armyId, [row]);
    await run('DELETE FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND id = ?;', [simulationId, armyId, groupId]);
    await applyArmyGroupNaming(simulationId, armyId);
  });
}

// Potez posljednje reforme; null kad reforma nije potrebna ili je država u ratu.
async function saveReformTurn(armyId, turnNumber) {
  await run('UPDATE simulation_armies SET reform_turn = ? WHERE id = ?;', [turnNumber, armyId]);
}

async function findReformTurn(armyId) {
  const [row] = await all('SELECT reform_turn FROM simulation_armies WHERE id = ?;', [armyId]);
  return row?.reform_turn === null || row?.reform_turn === undefined ? null : Number(row.reform_turn);
}

// Vojske koje mogu kupiti naoružanje od druge države: general smije kupovati, a državu ne vodi igrač.
async function listBuyerArmies(simulationId, sellerStateId) {
  const rows = await all(
    `SELECT a.id, a.state_id, s.name FROM simulation_mandates m
     INNER JOIN simulation_armies a ON a.id = m.army_id AND a.state_id = m.state_id AND a.is_allied_deployment = 0
     INNER JOIN simulation_states s ON s.id = m.state_id AND s.player_id IS NULL AND COALESCE(s.is_un_entity, 0) = 0 AND s.absorbed_into_state_id IS NULL
     WHERE m.simulation_id = ? AND m.state_id <> ? AND m.option_key = 'general.buy' AND m.enabled = 1 ORDER BY a.id ASC;`,
    [simulationId, sellerStateId]
  );
  return rows.map((row) => ({ armyId: Number(row.id), stateId: Number(row.state_id), name: row.name }));
}

export { disbandArmyUnit, findReformTurn, listBuyerArmies, saveReformTurn };
