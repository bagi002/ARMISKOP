import { all, run } from '../config/database.js';
import { RESERVE_TRANSIT_TURNS, resolveReserveTransit } from '../../../shared/weapons/armyReadinessPolicy.js';
import { resolveTransitTurns } from '../../../shared/government/index.js';
import { loadArmyGovernmentBonuses, loadGroupGovernmentBonuses } from './simulationGovernmentBonusRepository.js';
import {
  ARMY_ZONE,
  resolveGroupZone,
  resolveGroupZones,
  resolveReserveGroupIdsFromRows
} from '../../../shared/weapons/armyReserveGroups.js';
import { listArmyGroupRows } from './simulationArmyStructureShared.js';

async function listArmyGroupZones(simulationId, armyId) {
  return resolveGroupZones(await listArmyGroupRows(simulationId, armyId));
}

async function findGroupZone(simulationId, armyId, groupId) {
  return resolveGroupZone(await listArmyGroupZones(simulationId, armyId), groupId);
}

async function isGroupInReserve(simulationId, armyId, groupId) {
  return (await findGroupZone(simulationId, armyId, groupId)).zone === ARMY_ZONE.RESERVE;
}

async function findSimulationTurnNumber(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Math.max(0, Number(row?.turn_number) || 0);
}

// Jedinica u prelazu rezervnog sastava (REQ-SW-268) ne prima i ne predaje naoruzanje.
function ensureZoneNotChanging(zone) {
  if (zone.phase) {
    throw new Error(`Jedinica je u prelazu rezervnog sastava do poteza ${zone.readyTurn}; premještanje nije moguće.`);
  }
}

// Izvor premestanja: zona grupe stacka i potez u kojem se premesta.
async function buildReserveTransitSource(simulationId, sourceStack) {
  const zone = await findGroupZone(simulationId, Number(sourceStack.army_id), Number(sourceStack.group_id));
  ensureZoneNotChanging(zone);
  return { zone, currentTurn: await findSimulationTurnNumber(simulationId) };
}

// Mobilizator u vladi skracuje prelaz u aktivni sastav (najmanje 1 potez, REQ-SW-308).
function shortenActivation(transit, bonuses) {
  if (!transit || transit.kind !== 'to_active') return transit;
  const base = RESERVE_TRANSIT_TURNS.to_active;
  return { ...transit, readyTurn: transit.readyTurn - (base - resolveTransitTurns(base, bonuses)) };
}

async function resolveTransitForTarget(simulationId, armyId, groupId, transitSource) {
  const targetZone = await findGroupZone(simulationId, armyId, groupId);
  ensureZoneNotChanging(targetZone);
  const transit = resolveReserveTransit(transitSource.zone, targetZone, transitSource.currentTurn);
  return shortenActivation(transit, await loadArmyGovernmentBonuses(armyId));
}

function ensureStackNotInTransit(stack) {
  if (stack.transit_kind) {
    throw new Error(`Naoružanje "${stack.name}" je u prebacivanju (rezerva) do poteza ${stack.transit_ready_turn}.`);
  }
}

// Premestanje grupe sa podstablom preko granice zone stavlja svo njeno naoruzanje u prebacivanje.
async function applyGroupReserveTransition(simulationId, groupIds, wasZone, isZone) {
  const baseTransit = resolveReserveTransit(wasZone, isZone, await findSimulationTurnNumber(simulationId));
  if (!baseTransit || groupIds.length === 0) return;
  const transit = shortenActivation(baseTransit, await loadGroupGovernmentBonuses(groupIds[0]));
  ensureZoneNotChanging(wasZone);
  ensureZoneNotChanging(isZone);
  const placeholders = groupIds.map(() => '?').join(', ');
  await run(
    `UPDATE simulation_army_weapon_stacks SET transit_kind = ?, transit_ready_turn = ?
     WHERE simulation_id = ? AND group_id IN (${placeholders});`,
    [transit.kind, transit.readyTurn, simulationId, ...groupIds]
  );
}

export {
  applyGroupReserveTransition,
  buildReserveTransitSource,
  ensureStackNotInTransit,
  ensureZoneNotChanging,
  findGroupZone,
  findSimulationTurnNumber,
  isGroupInReserve,
  listArmyGroupZones,
  resolveReserveGroupIdsFromRows,
  resolveTransitForTarget
};
