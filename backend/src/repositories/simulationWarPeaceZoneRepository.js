import { all, run } from '../config/database.js';
import { buildPeaceTerritorialPlan } from '../../../shared/map/index.js';
import { createMapDomain, toCells } from '../models/simulationMapModel.js';
import { moveTerritoryKm2 } from './simulationAlliedTerritoryRepository.js';
import { listReservedBattleLocals } from './simulationBattleMapPlacementRepository.js';
import { loadActiveOpposingPairs } from './simulationMapMutationRepository.js';
import { findSimulationMap, saveMapOwnership } from './simulationMapRepository.js';

// Strana rata za svaku drzavu: ucesnici bilo kog statusa i clanice njihovih konfederacija.
async function loadWarSideByState(warId) {
  const rows = await all(
    `
      SELECT p.side, p.state_id, m.member_state_id
      FROM simulation_war_participants p
      LEFT JOIN simulation_confederation_members m ON m.confederation_state_id = p.state_id
      WHERE p.war_id = ? AND p.state_id IS NOT NULL;
    `,
    [warId]
  );
  const sideByState = new Map();
  const ambiguous = new Set();
  const assign = (stateId, side) => {
    if (sideByState.has(stateId) && sideByState.get(stateId) !== side) ambiguous.add(stateId);
    sideByState.set(stateId, side);
  };
  rows.forEach((row) => {
    assign(Number(row.state_id), row.side);
    if (row.member_state_id !== null) assign(Number(row.member_state_id), row.side);
  });
  ambiguous.forEach((stateId) => sideByState.delete(stateId));
  return sideByState;
}

async function loadStateNames(stateIds) {
  if (stateIds.length === 0) return new Map();
  const rows = await all(`SELECT id, name FROM simulation_states WHERE id IN (${stateIds.map(() => '?').join(', ')});`, stateIds);
  return new Map(rows.map((row) => [Number(row.id), row.name]));
}

async function insertZoneSettlement(context, entry, names) {
  await run(
    `INSERT INTO simulation_war_peace_zone_settlements (
       simulation_id, war_id, agreement_id, holder_state_id, official_state_id, holder_name_snapshot,
       official_name_snapshot, decision, settlement_kind, cell_count, amount_km2, map_cells
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [context.simulationId, context.warId, context.agreementId, entry.holderStateId, entry.officialStateId,
      names.get(entry.holderStateId) ?? `#${entry.holderStateId}`, names.get(entry.officialStateId) ?? `#${entry.officialStateId}`,
      entry.decision, entry.kind, entry.cells.length, entry.amountKm2, JSON.stringify(entry.cells)]
  );
}

function listPlanEntries(plan, domain) {
  const entries = [];
  plan.allyReturns.forEach((zone) => {
    if (zone.returnLocals.length) entries.push({ ...zone, kind: 'ally_return', decision: 'return', cells: toCells(domain, zone.returnLocals) });
  });
  plan.zones.forEach((zone) => {
    if (zone.returnLocals.length) entries.push({ ...zone, kind: 'occupation', decision: 'return', cells: toCells(domain, zone.returnLocals) });
    if (zone.annexLocals.length) entries.push({ ...zone, kind: 'occupation', decision: 'annex', cells: toCells(domain, zone.annexLocals) });
  });
  return entries;
}

// Razgranicenje mira (REQ-SW-134): povratak saveznicima i okupacione zone po principu
// i udelima. Poziva se posle izlazaka i poravnanja bitaka, pre izvrsivih odredbi.
async function settleOccupationZones(context, { principle, decisions }) {
  if (!principle) return null;
  const map = await findSimulationMap(context.simulationId);
  if (!map) return null;

  const [sideByState, activePairs] = await Promise.all([
    loadWarSideByState(context.warId),
    loadActiveOpposingPairs(context.simulationId)
  ]);
  const domain = createMapDomain(map);
  const plan = buildPeaceTerritorialPlan({
    domain,
    holders: map.holders,
    officials: map.officials,
    sideByState,
    isStillOpposed: (holder, official) => activePairs.has(`${holder}:${official}`),
    principle,
    decisions,
    reserved: await listReservedBattleLocals(context.simulationId, domain),
    unassignedAs: 'annex'
  });
  const entries = listPlanEntries(plan, domain);
  if (entries.length === 0) return plan;

  map.holders = plan.holders;
  map.officials = plan.officials;
  await saveMapOwnership(map);
  const names = await loadStateNames([...new Set(entries.flatMap((entry) => [entry.holderStateId, entry.officialStateId]))]);
  for (const entry of entries) {
    entry.amountKm2 = entry.decision === 'return'
      ? await moveTerritoryKm2(entry.holderStateId, entry.officialStateId, entry.cells.length * map.cellKm2)
      : entry.cells.length * map.cellKm2;
    await insertZoneSettlement(context, entry, names);
  }
  return plan;
}

export { loadWarSideByState, settleOccupationZones };
