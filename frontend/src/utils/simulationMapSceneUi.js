import { buildCityMarkers } from './cityEconomyUi';
import { buildMapDecor } from './mapEngine.js';
import { buildMapScene } from './mapRenderer/mapScene.js';
import { buildSimulationMapModel } from './simulationMapViewUi.js';
import { buildFogPath } from './mapFogUi.js';

// Scena mape simulacije iz zapisa /map (REQ-SW-335, REQ-SW-357): drzave, detalji, gradovi, bitke,
// jedinice, vazduhoplovne baze i radijusi iz pravila bitaka simulacije.
function buildRecordModel(record, mode = 'states') {
  return buildSimulationMapModel({ map: record.map, states: record.states, battles: record.battles, mode });
}

function buildRecordScene({ record, model, units = [], cityMarkers = null, decor = null }) {
  const stateById = new Map(record.states.map((state) => [String(state.id), state]));
  return buildMapScene({
    map: record.map,
    model,
    decor: decor ?? buildMapDecor(record.map, record.cities ?? [], record.map.decor ?? null),
    cityMarkers: cityMarkers ?? buildCityMarkers(record.map, record.cities ?? []),
    battles: record.battles ?? [],
    airBases: record.airBases ?? [],
    rules: record.battleRules ?? null,
    colorOf: (key) => stateById.get(String(key))?.color ?? '#6b7a74',
    nameOf: (key) => stateById.get(String(key))?.name ?? '',
    units,
    fogPath: buildFogPath(record.map, record.fog)
  });
}

export { buildRecordModel, buildRecordScene };
