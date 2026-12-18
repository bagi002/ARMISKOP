import { all, run } from '../../config/database.js';
import { isNameTaken } from '../../../../shared/naming/index.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { canAddChildUnder } from '../../../../shared/weapons/armyHierarchyPolicy.js';
import { ensureRepublicArmy } from '../confederation/secessionUnitSplitRepository.js';
import { relocateGroupSubtree } from '../simulationArmyCrossGroupTransferRepository.js';
import { toNamingNode } from '../simulationArmyGroupNamingRepository.js';
import { listArmyGroupRows } from '../simulationArmyStructureShared.js';

// Sve funkcije se pozivaju u transakciji pozivaoca.
function uniqueArmyName(base, names) {
  let name = base;
  for (let index = 2; isNameTaken(name, names); index += 1) name = `${base} ${index}`;
  return name;
}

// Vojska primaoca koja drzi samo poslate jedinice (REQ-SW-936). Odvojena je da je general, ministar odbrane i igrac
// primaoca ne diraju; naziv ne otkriva posiljaoca.
async function ensureDeploymentArmy(simulationId, recipient) {
  const [existing] = await all(
    'SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND is_allied_deployment = 1 ORDER BY id LIMIT 1;',
    [simulationId, recipient.id]
  );
  if (existing) return Number(existing.id);
  const names = (await all('SELECT name FROM simulation_armies WHERE simulation_id = ?;', [simulationId])).map((row) => row.name);
  const army = await run('INSERT INTO simulation_armies (simulation_id, state_id, name, is_allied_deployment) VALUES (?, ?, ?, 1);',
    [simulationId, recipient.id, uniqueArmyName(`Odred ${recipient.name}`, names)]);
  await run("INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name, is_default) VALUES (?, ?, NULL, 'unit', 'Rezerva', 1);",
    [simulationId, Number(army.lastID)]);
  return Number(army.lastID);
}

// Jedinica mijenja vojsku sa svim ljudima i naoruzanjem. Bez celije se pojavljuje u baznom (glavnom) gradu nove vojske.
async function moveUnitToArmy(simulationId, { groupId, fromArmyId, toArmyId, parentGroupId = null }) {
  await relocateGroupSubtree(simulationId, fromArmyId, [groupId], toArmyId, groupId, parentGroupId);
  await run('UPDATE simulation_army_groups SET map_cell = NULL, map_order = NULL, move_progress = 0, is_guerrilla = 0 WHERE id = ?;', [groupId]);
}

// Vojska u koju se jedinica vraca: izvorna, inace prva vojska posiljaoca (ili drzave kojoj je pripojen); nova ako je nema.
async function resolveHomeArmy(simulationId, deployment) {
  const [sender] = await all(
    'SELECT h.id, h.name FROM simulation_states s INNER JOIN simulation_states h ON h.id = COALESCE(s.absorbed_into_state_id, s.id) WHERE s.id = ?;',
    [deployment.senderStateId]
  );
  return ensureRepublicArmy(simulationId, Number(sender.id), sender.name, deployment.sourceArmyId);
}

// Stara nadredjena formacija, ako jos postoji u izvornoj vojsci i aktivna je; inace vrh vojske.
async function resolveHomeParent(simulationId, deployment, homeArmyId) {
  if (homeArmyId !== deployment.sourceArmyId || deployment.sourceParentGroupId === null) return null;
  const rows = await listArmyGroupRows(simulationId, homeArmyId);
  const parent = rows.find((row) => Number(row.id) === deployment.sourceParentGroupId && row.group_type === 'holding');
  if (!parent) return null;
  const zone = resolveGroupZone(resolveGroupZones(rows), parent.id);
  if (zone.zone !== ARMY_ZONE.ACTIVE || zone.phase) return null;
  return canAddChildUnder(rows.map(toNamingNode), Number(parent.id)) ? Number(parent.id) : null;
}

async function moveUnitHome(simulationId, deployment) {
  const homeArmyId = await resolveHomeArmy(simulationId, deployment);
  const parentGroupId = await resolveHomeParent(simulationId, deployment, homeArmyId);
  await moveUnitToArmy(simulationId, { groupId: deployment.groupId, fromArmyId: deployment.armyId, toArmyId: homeArmyId, parentGroupId });
  return homeArmyId;
}

// Ljuska potpuno unistene jedinice (bez ljudi i naoruzanja).
async function deleteDestroyedUnit(groupId) {
  await run('DELETE FROM simulation_army_weapon_stacks WHERE group_id = ? AND quantity <= 0;', [groupId]);
  await run('DELETE FROM simulation_army_groups WHERE id = ?;', [groupId]);
}

// Prazna vojska poslatih jedinica se gasi; vojska sa bilo cime (ljudi, naoruzanje, novac) ostaje.
async function removeEmptyDeploymentArmies(simulationId) {
  await run(
    `DELETE FROM simulation_armies WHERE simulation_id = ? AND is_allied_deployment = 1
       AND NOT EXISTS (SELECT 1 FROM simulation_army_groups g WHERE g.army_id = simulation_armies.id AND COALESCE(g.is_default, 0) = 0)
       AND NOT EXISTS (SELECT 1 FROM simulation_army_weapon_stacks w WHERE w.army_id = simulation_armies.id)
       AND NOT EXISTS (SELECT 1 FROM simulation_army_budget_pots p WHERE p.army_id = simulation_armies.id AND ABS(p.balance) > 0.005);`,
    [simulationId]
  );
}

export { deleteDestroyedUnit, ensureDeploymentArmy, moveUnitHome, moveUnitToArmy, removeEmptyDeploymentArmies };
