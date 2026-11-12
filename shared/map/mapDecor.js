import { normalizeDecorSettings } from './decorSettings.js';
import { buildForests, buildWaves } from './landscapeDecor.js';
import { buildRivers } from './riverNetwork.js';
import { buildRoadNetwork } from './roadNetwork.js';
import { buildSettlements } from './settlementShapes.js';
import { buildTerrainField } from './terrainField.js';

// Kozmeticki detalji mape (REQ-SW-336..339, REQ-SW-343): isti seed, gradovi i podesavanja daju iste
// detalje na serveru i klijentu. Detalji ne uticu na igru. cities: [{ id, cell, population, isCapital }];
// settings: podesavanja i rucne izmjene iz koraka "Detalji mape" (bez njih podrazumijevani izgled).
function normalizeCities(map, cities) {
  const landSet = new Set(map.landCells.map(Number));
  return (cities ?? [])
    .filter((city) => city && landSet.has(Number(city.cell)))
    .map((city) => ({ id: city.id, cell: Number(city.cell), population: Number(city.population) || 0, isCapital: Boolean(city.isCapital) }));
}

function buildMapDecor(map, cities = [], rawSettings = null) {
  const settings = normalizeDecorSettings(rawSettings);
  const field = buildTerrainField(map, settings.seed ?? map.seed);
  const cityList = normalizeCities(map, cities);
  const { rivers, lakes } = buildRivers(field, settings);
  const forests = buildForests(field, cityList.map((city) => city.cell), settings);
  const network = buildRoadNetwork(field, cityList, rivers, settings);
  return {
    rivers,
    lakes,
    forests,
    waves: buildWaves(field),
    roads: network.roads,
    railways: network.railways,
    bridges: network.bridges,
    settlements: buildSettlements(field.grid, cityList, map.seed),
    settings
  };
}

export { buildMapDecor };
