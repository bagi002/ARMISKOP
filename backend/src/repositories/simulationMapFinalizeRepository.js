import { all } from '../config/database.js';
import { resolveWarChange } from '../../../shared/map/warChangeSettlement.js';
import { createMapDomain } from '../models/simulationMapModel.js';
import { moveTerritoryKm2 } from './simulationAlliedTerritoryRepository.js';
import { listReservedBattleLocals } from './simulationBattleMapPlacementRepository.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';
import { loadActiveOpposingPairs, loadEverOpposingPairs } from './simulationMapMutationRepository.js';
import { findSimulationMap, saveMapOwnership } from './simulationMapRepository.js';

async function loadStateKinds(simulationId) {
  const rows = await all(
    `SELECT id, COALESCE(is_confederation, 0) AS confederation, COALESCE(is_un_entity, 0) AS un
     FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  const pick = (test) => new Set(rows.filter(test).map((row) => Number(row.id)));
  return {
    confederations: pick((row) => Number(row.confederation) === 1),
    regular: pick((row) => Number(row.confederation) !== 1 && Number(row.un) !== 1)
  };
}

async function returnTerritory(returns, cellKm2) {
  for (const { holder, official, cells } of returns.values()) await moveTerritoryKm2(holder, official, cells * cellKm2);
}

// Srafura nestaje kada drzave vise nisu aktivni protivnici: stanje na terenu postaje zvanicno, a okupirani gradovi
// punopravno vlasnistvo (REQ-SW-130). Izuzetak (REQ-SW-944, #428): polje drzave sa kojom drzalac nikad nije ratovao
// ostaje okupirano dok drzalac ratuje, a kada vise ne ratuje vraca se zvanicnom vlasniku.
async function finalizeMapWarChanges(simulationId) {
  const map = await findSimulationMap(simulationId);
  if (!map) return 0;

  const [active, ever, { confederations, regular }, reserved] = await Promise.all([
    loadActiveOpposingPairs(simulationId),
    loadEverOpposingPairs(simulationId),
    loadStateKinds(simulationId),
    listReservedBattleLocals(simulationId, createMapDomain(map))
  ]);
  const atWar = new Set([...active].map((pair) => Number(pair.split(':')[0])));
  const returns = new Map();
  let changed = 0;
  map.holders.forEach((holder, local) => {
    const official = map.officials[local];
    if (holder === official) return;
    const pair = `${holder}:${official}`;
    const outcome = resolveWarChange({
      stillOpposed: active.has(pair),
      everOpposed: ever.has(pair),
      holderIsConfederation: confederations.has(Number(holder)),
      officialIsRegular: regular.has(Number(official)),
      holderIsRegular: regular.has(Number(holder)),
      holderAtWar: atWar.has(Number(holder)),
      reserved: reserved.has(local)
    });
    if (outcome === 'keep') return;
    changed += 1;
    if (outcome === 'recognize') {
      map.officials[local] = holder;
      return;
    }
    map.holders[local] = official;
    const entry = returns.get(pair) ?? { holder: Number(holder), official: Number(official), cells: 0 };
    entry.cells += 1;
    returns.set(pair, entry);
  });

  if (changed > 0) await saveMapOwnership(map);
  await returnTerritory(returns, map.cellKm2);
  await syncSimulationCities(simulationId);
  return changed;
}

export { finalizeMapWarChanges };
