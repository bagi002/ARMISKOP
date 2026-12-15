import { buildCityMarkers } from './cityEconomyUi';
import { buildMapDecor } from './mapEngine.js';
import { buildMapScene } from './mapRenderer/mapScene.js';
import { buildSimulationMapModel } from './simulationMapViewUi.js';
import { buildFogPath } from './mapFogUi.js';
import { nationalityColor } from './nationalityUi.js';

// Scena mape simulacije iz zapisa /map (REQ-SW-335, REQ-SW-357): drzave, detalji, gradovi, bitke,
// jedinice, vazduhoplovne baze i radijusi; etnicki mod (REQ-SW-691).
function buildRecordModel(record, mode = 'states') {
  return buildSimulationMapModel({
    map: record.map,
    states: record.states,
    battles: record.battles,
    mode,
    cities: record.cities
  });
}

function buildRecordScene({ record, model, units = [], showUnits = true, cityMarkers = null, decor = null, mode = 'states' }) {
  const stateById = new Map(record.states.map((state) => [String(state.id), state]));
  const nationalityByKey = new Map(
    (record.nationalities ?? []).map((entry, index) => [
      `n${entry.id}`,
      { name: entry.name, color: nationalityColor(entry, index) }
    ])
  );

  return buildMapScene({
    map: record.map,
    model,
    decor: decor ?? buildMapDecor(record.map, record.cities ?? [], record.map.decor ?? null),
    cityMarkers: cityMarkers ?? buildCityMarkers(record.map, record.cities ?? []),
    battles: record.battles ?? [],
    airBases: record.airBases ?? [],
    rules: record.battleRules ?? null,
    colorOf: (key) => {
      if (mode === 'nationalities') return nationalityByKey.get(String(key))?.color ?? '#6b7a74';
      return stateById.get(String(key))?.color ?? '#6b7a74';
    },
    nameOf: (key) => {
      if (mode === 'nationalities') return nationalityByKey.get(String(key))?.name ?? '';
      return stateById.get(String(key))?.name ?? '';
    },
    units: showUnits ? units : [],
    fogPath: buildFogPath(record.map, record.fog)
  });
}

export { buildRecordModel, buildRecordScene };
