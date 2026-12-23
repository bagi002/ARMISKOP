import { all, run } from '../config/database.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { setSimulationArmyGroupEliteLevel } from './simulationArmyEliteSwapRepository.js';
import { ensureEngagedGroupStaysActive, setSimulationArmyGroupFormation } from './simulationArmyFormationRepository.js';
import { applyArmyGroupNaming } from './simulationArmyGroupNamingRepository.js';
import { refillGroupFromReserve } from './simulationArmyRefillRepository.js';
import { upgradeGroupFromReserve } from './simulationArmyReserveUpgradeRepository.js';
import { createSimulationArmyGroup, inTransaction, updateSimulationArmyGroup } from './simulationArmyStructureGroupRepository.js';
import { resolveDescendantGroupIds } from './simulationArmyStructureGroupTree.js';
import { ensureArmyInSimulation, ensureSimulationExists, listArmyGroupRows } from './simulationArmyStructureShared.js';
import { presentChangedArmy, withoutArmyView } from './simulationArmyViewScope.js';

// Radnje nad vise jedinica i formacija jedne vojske u jednoj transakciji (REQ-SW-1360): greska ponistava sve.
async function runBatch(simulationId, armyId, work) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  const batch = await withoutArmyView(() => inTransaction(work));
  return { ...(await presentChangedArmy(simulationId, armyId)), batch };
}

function requireRows(rows, groupIds) {
  const byId = new Map(rows.map((row) => [Number(row.id), row]));
  return groupIds.map((id) => {
    const row = byId.get(Number(id));
    if (!row) throw new Error('Grupa nije pronadjena u izabranoj vojsci.');
    return row;
  });
}

// Formacija bez ijedne podredjene grupe i bez naoruzanja; vid vojske i rezervni sastav se ne diraju.
async function removeEmptiedHoldings(simulationId, armyId, parentIds) {
  const removed = [];
  for (const parentId of parentIds) {
    const [row] = await all(
      `SELECT holding.id, holding.name FROM simulation_army_groups holding
       WHERE holding.id = ? AND holding.simulation_id = ? AND holding.army_id = ? AND holding.group_type = 'holding'
         AND holding.branch_kind IS NULL AND holding.is_default = 0 AND holding.formation_status IS NULL
         AND NOT EXISTS (SELECT 1 FROM simulation_army_groups child WHERE child.parent_group_id = holding.id)
         AND NOT EXISTS (SELECT 1 FROM simulation_army_weapon_stacks stack WHERE stack.group_id = holding.id);`,
      [parentId, simulationId, armyId]
    );
    if (!row) continue;
    await run('DELETE FROM simulation_army_groups WHERE id = ?;', [parentId]);
    removed.push(row.name);
  }
  return removed;
}

// Nova formacija staje uz dosadasnju nadredjenu izabranih grupa, ispod istog vida; bez zajednickog pretka je na vrhu vojske.
function resolveSharedParentId(rows, sources) {
  const byId = new Map(rows.map((row) => [Number(row.id), row]));
  const ancestorsOf = (row) => {
    const chain = [];
    for (let id = Number(row.parent_group_id); byId.has(id) && !chain.includes(id); id = Number(byId.get(id).parent_group_id)) chain.push(id);
    return chain;
  };
  const chains = sources.map(ancestorsOf);
  const shared = chains[0].find((id) => chains.every((chain) => chain.includes(id)));
  if (!shared) return null;
  const isDirectParent = sources.some((row) => Number(row.parent_group_id) === shared);
  return isDirectParent && !byId.get(shared).branch_kind ? byId.get(shared).parent_group_id ?? null : shared;
}

async function createFormation(simulationId, armyId, { name }, parentGroupId) {
  await createSimulationArmyGroup(
    simulationId, armyId,
    { type: 'holding', name, nameIsAuto: !name, parentGroupId, branchKind: null },
    { transactional: false, present: false }
  );
  const [row] = await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ?;', [simulationId, armyId]);
  return Number(row.id);
}

// moves: [{ groupId, parentGroupId }]; formation: nova formacija u koju idu sve grupe iz moves.
async function moveSimulationArmyGroups(simulationId, armyId, { moves, formation = null, removeEmptied = false }) {
  return runBatch(simulationId, armyId, async () => {
    const rows = await listArmyGroupRows(simulationId, armyId);
    const sources = requireRows(rows, moves.map((move) => move.groupId));
    if (sources.some((row) => Number(row.is_default) === 1)) throw new Error('Grupa "Rezerva" ne moze se premjestiti u formaciju.');
    if (sources.some((row) => row.branch_kind)) throw new Error('Vid vojske je uvijek na vrhu vojske (bez nadredjene grupe).');
    const formationId = formation ? await createFormation(simulationId, armyId, formation, formation.parentGroupId === undefined ? resolveSharedParentId(rows, sources) : formation.parentGroupId) : null;
    let moved = 0;
    for (const [index, move] of moves.entries()) {
      const parentGroupId = formationId ?? move.parentGroupId;
      if ((sources[index].parent_group_id ?? null) === parentGroupId) continue;
      await ensureEngagedGroupStaysActive(simulationId, armyId, move.groupId, parentGroupId);
      await updateSimulationArmyGroup(simulationId, armyId, move.groupId, { parentGroupId }, { transactional: false, naming: false, present: false });
      moved += 1;
    }
    // Nova formacija je numerisana dok je bila prazna; poslije premjestanja joj se mijenja nivo i broj.
    if (formationId) await run('UPDATE simulation_army_groups SET name_ordinal = NULL WHERE id = ?;', [formationId]);
    const parentIds = new Set(sources.map((row) => Number(row.parent_group_id)).filter((id) => id > 0 && id !== formationId));
    const removed = removeEmptied ? await removeEmptiedHoldings(simulationId, armyId, parentIds) : [];
    await applyArmyGroupNaming(simulationId, armyId);
    return { applied: moved, skipped: moves.length - moved, removed, formationId };
  });
}

function expandToUnits(rows, selected) {
  const byId = new Map(rows.map((row) => [Number(row.id), row]));
  const ids = new Set(selected.flatMap((row) => [Number(row.id), ...resolveDescendantGroupIds(rows, Number(row.id))]));
  return [...ids].map((id) => byId.get(id)).filter((row) => row.group_type === 'unit' && Number(row.is_default) !== 1);
}

// Rezervni sastav: ulaze aktivne jedinice, a aktivira se nosilac oznake samo kada je cio u izboru.
function resolveFormationTargets(rows, selected, action) {
  const zones = resolveGroupZones(rows);
  const units = expandToUnits(rows, selected);
  if (action === 'reserve') return units.filter((row) => resolveGroupZone(zones, row.id).zone === ARMY_ZONE.ACTIVE).map((row) => Number(row.id));
  const inside = new Set(selected.flatMap((row) => [Number(row.id), ...resolveDescendantGroupIds(rows, Number(row.id))]));
  const owners = units.map((row) => resolveGroupZone(zones, row.id))
    .filter((zone) => zone.zone === ARMY_ZONE.FORMATION && !zone.phase && inside.has(zone.ownerGroupId));
  return [...new Set(owners.map((zone) => zone.ownerGroupId))];
}

const ACTIONS = Object.freeze({
  refill: async ({ simulationId, armyId, selected }) => {
    let applied = 0;
    for (const row of selected) applied += await refillGroupFromReserve(simulationId, armyId, Number(row.id));
    return { applied, skipped: 0 };
  },
  upgrade: async ({ simulationId, armyId, selected }) => {
    let applied = 0;
    for (const row of selected) applied += await upgradeGroupFromReserve(simulationId, armyId, Number(row.id));
    return { applied, skipped: 0 };
  },
  elite: async ({ simulationId, armyId, rows, selected, eliteLevel }) => {
    const units = expandToUnits(rows, selected);
    for (const unit of units) await setSimulationArmyGroupEliteLevel(simulationId, armyId, Number(unit.id), eliteLevel, { present: false });
    return { applied: units.length, skipped: 0 };
  },
  autoRefill: async ({ rows, selected, enabled }) => {
    const units = expandToUnits(rows, selected);
    for (const unit of units) await run('UPDATE simulation_army_groups SET auto_refill = ? WHERE id = ?;', [enabled ? 1 : 0, Number(unit.id)]);
    return { applied: units.length, skipped: 0 };
  },
  formation: async ({ simulationId, armyId, rows, selected, formationAction }) => {
    const targets = resolveFormationTargets(rows, selected, formationAction);
    if (!targets.length) {
      throw new Error(formationAction === 'reserve' ? 'U izboru nema aktivne jedinice.' : 'U izboru nema rezervnog sastava koji se moze aktivirati.');
    }
    for (const id of targets) await setSimulationArmyGroupFormation(simulationId, armyId, id, { action: formationAction });
    return { applied: targets.length, skipped: Math.max(0, expandToUnits(rows, selected).length - targets.length) };
  },
  // Prostor zadat visoj formaciji ponistava ranije prostore njenih podredjenih: oni dobijaju dio novog (REQ-SW-1377).
  area: async ({ rows, selected, area }) => {
    if (selected.some((row) => row.group_type !== 'holding' || row.branch_kind)) throw new Error('Prostor se zadaje formaciji: brigadi, diviziji ili armiji.');
    for (const row of selected) {
      await run('UPDATE simulation_army_groups SET map_area = ? WHERE id = ?;', [area ? JSON.stringify(area) : null, Number(row.id)]);
      if (!area) continue;
      for (const id of resolveDescendantGroupIds(rows, Number(row.id))) await run('UPDATE simulation_army_groups SET map_area = NULL WHERE id = ?;', [Number(id)]);
    }
    return { applied: selected.length, skipped: 0 };
  }
});

async function runSimulationArmyGroupsAction(simulationId, armyId, { action, groupIds, ...params }) {
  return runBatch(simulationId, armyId, async () => {
    const rows = await listArmyGroupRows(simulationId, armyId);
    const selected = requireRows(rows, groupIds);
    if (selected.some((row) => Number(row.is_default) === 1)) throw new Error('Rezerva je izvor naoruzanja; izaberi jedinice ili formacije.');
    return ACTIONS[action]({ simulationId, armyId, rows, selected, ...params });
  });
}

export { moveSimulationArmyGroups, runBatch, runSimulationArmyGroupsAction };
