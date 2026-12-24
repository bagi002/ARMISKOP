import { all } from '../config/database.js';
import { computeBattleAreas } from '../../../shared/map/index.js';
import { validationError } from '../services/warErrors.js';
import { createMapDomain, parseJson, toCells, toLocals } from '../models/simulationMapModel.js';
import { findSimulationMap } from './simulationMapRepository.js';
import { listActiveDemilitarizedZones } from './simulationPeaceObligationRepository.js';

function cellsForKm2(km2, cellKm2) {
  return Math.max(1, Math.round(Number(km2) / cellKm2));
}

async function listReservedBattleLocals(simulationId, domain, excludeBattleId = null) {
  const rows = await all(
    `
      SELECT id, map_target_cells, map_backline_cells
      FROM simulation_battles
      WHERE simulation_id = ? AND status = 'active';
    `,
    [simulationId]
  );
  const reserved = new Set();
  rows.filter((row) => Number(row.id) !== excludeBattleId).forEach((row) => {
    toLocals(domain, parseJson(row.map_target_cells, [])).forEach((local) => reserved.add(local));
    toLocals(domain, parseJson(row.map_backline_cells, [])).forEach((local) => reserved.add(local));
  });
  return reserved;
}

function computePlacement({ map, domain, reserved, attackerStateId, defenderStateId, anchor, widthFactor, targetTerritory, backlineTerritory }) {
  const areas = computeBattleAreas({
    domain,
    holders: map.holders,
    attackerStateId,
    defenderStateId,
    anchor,
    widthFactor,
    targetCellCount: cellsForKm2(targetTerritory, map.cellKm2),
    backlineCellCount: cellsForKm2(backlineTerritory, map.cellKm2),
    reserved
  });
  if (areas.error) return areas;
  return {
    anchorX: Number(anchor.x),
    anchorY: Number(anchor.y),
    widthFactor: areas.width,
    targetCells: toCells(domain, areas.target),
    backlineCells: toCells(domain, areas.backline)
  };
}

// Kada simulacija ima mapu, bitka mora imati izabran deo zajednicke granice.
async function resolveBattleMapPlacement(simulationId, payload, territorialActors) {
  const map = await findSimulationMap(simulationId);
  if (!map) return null;
  if (!payload.mapPlacement) {
    throw validationError('Izaberite dio granice na mapi na kojem se vodi bitka.', 'battle_map_placement_required');
  }

  const domain = createMapDomain(map);
  const reserved = await listReservedBattleLocals(simulationId, domain);
  const demilitarized = (await listActiveDemilitarizedZones(simulationId)).flatMap((zone) => toLocals(domain, zone.cells));
  demilitarized.forEach((local) => reserved.add(local));
  const placement = computePlacement({
    map,
    domain,
    reserved,
    attackerStateId: territorialActors.attacker.stateId,
    defenderStateId: territorialActors.defender.stateId,
    anchor: payload.mapPlacement,
    widthFactor: payload.mapPlacement.widthFactor,
    targetTerritory: payload.targetTerritory,
    backlineTerritory: payload.backlineTerritory
  });

  if (placement.error === 'no_border') {
    throw validationError('Teritorijalni nosioci napada i odbrane se ne granice na mapi.', 'battle_states_not_bordering');
  }
  if (placement.error === 'border_reserved') {
    throw validationError(
      demilitarized.length > 0
        ? 'Cijela zajednička granica je zauzeta drugim aktivnim bitkama ili demilitarizovanom zonom mirovnog sporazuma.'
        : 'Cijela zajednička granica je već zauzeta drugim aktivnim bitkama.',
      'battle_border_reserved'
    );
  }
  return placement;
}

export { cellsForKm2, computePlacement, listReservedBattleLocals, resolveBattleMapPlacement };
