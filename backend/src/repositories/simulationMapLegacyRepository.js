import { selectTransferLocals } from '../../../shared/map/index.js';
import { conflictError, validationError } from '../services/warErrors.js';
import { createMapDomain } from '../models/simulationMapModel.js';
import { resolveStateColors } from '../models/simulationMapStatePolicy.js';
import { computePlacement } from './simulationBattleMapPlacementRepository.js';
import { createSimulationMapFromLayout } from './simulationMapBuildRepository.js';
import {
  listActiveMapBattleRows,
  listCompletedActiveWarTransfers,
  listMapStateRows
} from './simulationMapReadRepository.js';
import {
  findSimulationMap,
  hasSimulationMap,
  saveMapOwnership,
  updateBattleMapPlacement,
  updateStateColor
} from './simulationMapRepository.js';
import { withTransaction } from './simulationWarWriteHelpers.js';

// Teritorije osvojene u jos aktivnim ratovima dobijaju srafuru (zvanicno
// pripadaju gubitniku dok se rat ne zavrsi).
async function applyActiveWarHatching(map, domain) {
  const virtualHolders = [...map.holders];
  for (const row of await listCompletedActiveWarTransfers(map.simulationId)) {
    const transfer = Number(row.territory_transfer);
    const gainer = Number(transfer > 0 ? row.attacker_state_id : row.defender_state_id);
    const loser = Number(transfer > 0 ? row.defender_state_id : row.attacker_state_id);
    const count = Math.round(Math.abs(transfer) / map.cellKm2);
    if (count === 0) continue;
    selectTransferLocals({ domain, holders: virtualHolders, fromStateId: gainer, toStateId: loser, count }).forEach((local) => {
      virtualHolders[local] = loser;
      map.officials[local] = loser;
    });
  }
}

function resolveDefaultAnchor(domain, holders, attackerStateId, defenderStateId, reserved) {
  const border = [];
  for (let local = 0; local < domain.count; local += 1) {
    if (holders[local] !== defenderStateId || reserved.has(local)) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor >= 0 && holders[neighbor] === attackerStateId) {
        border.push(local);
        break;
      }
    }
  }
  if (border.length === 0) return null;
  const meanX = border.reduce((sum, local) => sum + domain.x[local], 0) / border.length;
  const meanY = border.reduce((sum, local) => sum + domain.y[local], 0) / border.length;
  const middle = border.reduce((best, local) => (Math.hypot(domain.x[local] - meanX, domain.y[local] - meanY)
    < Math.hypot(domain.x[best] - meanX, domain.y[best] - meanY) ? local : best), border[0]);
  return { x: domain.x[middle], y: domain.y[middle] };
}

async function placeActiveBattles(map, domain) {
  const reserved = new Set();
  for (const row of await listActiveMapBattleRows(map.simulationId)) {
    const attackerStateId = Number(row.attacker_state_id);
    const defenderStateId = Number(row.defender_state_id);
    const anchor = resolveDefaultAnchor(domain, map.holders, attackerStateId, defenderStateId, reserved);
    if (!anchor) continue;
    const placement = computePlacement({
      map, domain, reserved, attackerStateId, defenderStateId, anchor, widthFactor: null,
      targetTerritory: row.target_territory, backlineTerritory: row.backline_territory
    });
    if (placement.error) continue;
    [...placement.targetCells, ...placement.backlineCells].forEach((cell) => reserved.add(domain.localByCell.get(cell)));
    await updateBattleMapPlacement(Number(row.id), placement);
  }
}

async function persistColors(stateRows, chosenColors) {
  const colors = resolveStateColors(stateRows);
  for (const row of stateRows.filter((state) => !state.is_un_entity)) {
    const chosen = chosenColors[String(row.id)];
    if (chosen) await updateStateColor(Number(row.id), chosen);
    else if (!row.color) await updateStateColor(Number(row.id), colors.get(Number(row.id)));
  }
}

async function createMapForExistingSimulation(simulationId, { seed, anchors, colors = {} }) {
  return withTransaction(async () => {
    if (await hasSimulationMap(simulationId)) throw conflictError('Simulacija vec ima mapu.', 'map_exists');

    const stateRows = await listMapStateRows(simulationId);
    const entries = stateRows
      .filter((row) => !row.is_un_entity && !row.is_confederation && Number(row.territories) > 0)
      .map((row) => ({
        key: String(row.id),
        stateId: Number(row.id),
        km2: Number(row.territories),
        groupKey: row.confederation_state_id === null ? null : String(row.confederation_state_id)
      }));
    if (entries.length === 0) throw validationError('Nijedna drzava nema teritoriju za mapu.', 'map_without_territory');

    await createSimulationMapFromLayout({ simulationId, seed, anchors, entries });
    const map = await findSimulationMap(simulationId);
    const domain = createMapDomain(map);
    await applyActiveWarHatching(map, domain);
    await saveMapOwnership(map);
    await placeActiveBattles(map, domain);
    await persistColors(stateRows, colors);
    return map;
  });
}

export { createMapForExistingSimulation };
