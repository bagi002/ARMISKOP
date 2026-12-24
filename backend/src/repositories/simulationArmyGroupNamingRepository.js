import { run } from '../config/database.js';
import { MAX_ARMY_DEPTH, hasNewDepthViolation } from '../../../shared/weapons/armyHierarchyPolicy.js';
import { planArmyGroupNames } from '../../../shared/weapons/unitNamingPolicy.js';
import { listArmyGroupRows } from './simulationArmyStructureShared.js';
import { toNamingNode } from '../models/armyGroupNamingModel.js';

const DEPTH_EXCEEDED_CODE = 'army_depth_exceeded';

function depthExceededError() {
  const error = new Error(`Vojska može imati najviše ${MAX_ARMY_DEPTH} nivoa ispod sebe; ova promjena pravi peti nivo.`);
  error.code = DEPTH_EXCEEDED_CODE;
  error.statusCode = 409;
  return error;
}

// Odbija samo nova prekoracenja (REQ-SW-328); redovi su u obliku simulation_army_groups.
function ensureArmyDepthAllowed(beforeRows, afterRows) {
  if (hasNewDepthViolation(beforeRows.map(toNamingNode), afterRows.map(toNamingNode))) throw depthExceededError();
}

// Ponovo racuna redne brojeve i automatske nazive cele vojske (REQ-SW-327, REQ-SW-329); poziva se u transakciji.
async function applyArmyGroupNaming(simulationId, armyId) {
  const rows = await listArmyGroupRows(simulationId, armyId);
  const plan = planArmyGroupNames(rows.map(toNamingNode));
  for (const row of rows) {
    const entry = plan.get(String(row.id));
    if (!entry) continue;
    const isAuto = Number(row.name_is_auto ?? 0) === 1;
    const name = isAuto ? entry.templateName : row.name;
    if (Number(row.name_ordinal) === entry.ordinal && name === row.name) continue;
    await run('UPDATE simulation_army_groups SET name = ?, name_ordinal = ? WHERE id = ?;', [name, entry.ordinal, row.id]);
  }
}

// Za izmjenu naziva: true/false iz API-ja, bez polja naziv razlicit od trenutnog postaje rucni.
function resolveNameIsAuto(groupRow, payload) {
  if (typeof payload.nameIsAuto === 'boolean') return payload.nameIsAuto;
  if (!payload.name || payload.name === groupRow.name) return Number(groupRow.name_is_auto ?? 0) === 1;
  return false;
}

export { DEPTH_EXCEEDED_CODE, applyArmyGroupNaming, ensureArmyDepthAllowed, resolveNameIsAuto, toNamingNode };
