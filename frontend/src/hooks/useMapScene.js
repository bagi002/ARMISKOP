import { useMemo } from 'react';
import { buildCityMarkers } from '../utils/cityEconomyUi';
import { orderLegendMineFirst, resolveMineKeys } from '../utils/mapFocusUi';
import { buildMapDecor } from '../utils/mapEngine.js';
import { buildRecordModel, buildRecordScene } from '../utils/simulationMapSceneUi.js';
import { buildLegendEntries } from '../utils/simulationMapViewUi.js';

// Geometrija, scena i stavke legende mape (REQ-SW-335, REQ-SW-955). Zavisi samo od zapisa, nacina prikaza i jedinica:
// otvaranje panela, pretrage ili legende ovdje ne ulazi, pa ne gradi novu scenu i ne crta geometriju ponovo.
function useMapScene({ record, mode, units, showUnits, ownStateIds, isPlayerView }) {
  const cityMarkers = useMemo(() => buildCityMarkers(record.map, record.cities ?? []), [record.map, record.cities]);
  const model = useMemo(() => buildRecordModel(record, mode), [record, mode]);
  const mineKeys = useMemo(
    () => (mode === 'nationalities' || !isPlayerView ? null : resolveMineKeys(record.states, ownStateIds, mode)),
    [isPlayerView, record.states, ownStateIds, mode]
  );
  const legend = useMemo(
    () => orderLegendMineFirst(
      buildLegendEntries(record.states, mode, record.nationalities, model.cellCountByOwner, record.map.cellKm2),
      mineKeys
    ),
    [record.states, record.nationalities, mode, model.cellCountByOwner, record.map.cellKm2, mineKeys]
  );
  const decor = useMemo(() => buildMapDecor(record.map, record.cities ?? [], record.map.decor ?? null), [record.map, record.cities]);
  const scene = useMemo(
    () => buildRecordScene({ record, model, decor, cityMarkers, units, showUnits, mode }),
    [record, model, decor, cityMarkers, units, showUnits, mode]
  );
  return { cityMarkers, model, legend, scene };
}

export default useMapScene;
