import { selectReturnedLocals } from '../../../../shared/diplomacy/independenceAidPolicy.js';
import { moveTerritoryKm2 } from '../simulationAlliedTerritoryRepository.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { loadActiveOpposingPairs } from '../simulationMapMutationRepository.js';
import { findSimulationMap, saveMapOwnership } from '../simulationMapRepository.js';

// Status quo ante za trece drzave povucene iz rata za nezavisnost (REQ-SW-906): sve sto su zauzele (i sto je
// njima zauzeto) a vise nije u aktivnom sukobu vraca se zvanicnom vlasniku zajedno sa km2.
// Poziva se unutar transakcije, posle oznacavanja izlaska ucesnika.
async function returnWithdrawnTerritory(simulationId, stateIds) {
  if (stateIds.length === 0) return [];
  const map = await findSimulationMap(simulationId);
  if (!map) return [];
  const pairs = await loadActiveOpposingPairs(simulationId);
  const returned = selectReturnedLocals({
    holders: map.holders,
    officials: map.officials,
    stateIds,
    isStillOpposed: (holder, official) => pairs.has(`${holder}:${official}`)
  });
  if (returned.length === 0) return [];

  const byPair = new Map();
  returned.forEach(({ local, holder, official }) => {
    map.holders[local] = official;
    const key = `${holder}:${official}`;
    const entry = byPair.get(key) ?? { holderStateId: holder, officialStateId: official, cells: 0, km2: 0 };
    entry.cells += 1;
    byPair.set(key, entry);
  });
  await saveMapOwnership(map);
  for (const entry of byPair.values()) {
    entry.km2 = await moveTerritoryKm2(entry.holderStateId, entry.officialStateId, entry.cells * map.cellKm2);
  }
  await syncSimulationCities(simulationId);
  return [...byPair.values()];
}

export { returnWithdrawnTerritory };
