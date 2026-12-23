import { useState } from 'react';
import { normalizeMapBranch } from '../utils/mapBranchFilterUi';

const LEGEND_STORAGE_KEY = 'armiskop.mapLegendVisible';
const DECOR_STORAGE_KEY = 'armiskop.mapDecorVisible';
const CITY_BORDERS_STORAGE_KEY = 'armiskop.mapCityBordersVisible';

function readFlag(key, fallback = true) {
  try {
    const stored = globalThis.localStorage?.getItem(key);
    return stored === null || stored === undefined ? fallback : stored !== 'false';
  } catch {
    return fallback;
  }
}

function writeFlag(key, value) {
  try {
    globalThis.localStorage?.setItem(key, String(value));
  } catch {
    // Podesavanje prikaza nije kriticno ako skladiste nije dostupno.
  }
}

// Prikaz mape (REQ-SW-586, REQ-SW-696): legenda, detalji i granice opstina se pamte; gradovi, vid vojske i nacin prikaza vaze do izlaska.
function useMapViewPreferences(initialView, { defaultLegend = true } = {}) {
  const [mode, setMode] = useState(initialView?.mode ?? 'states');
  const [areCitiesVisible, setCitiesVisible] = useState(initialView?.areCitiesVisible ?? true);
  const [areUnitsVisible, setUnitsVisible] = useState(initialView?.areUnitsVisible ?? true);
  const [unitBranch, setUnitBranch] = useState(() => normalizeMapBranch(initialView?.unitBranch));
  const [areDetailsVisible, setDetailsVisible] = useState(() => readFlag(DECOR_STORAGE_KEY));
  const [areCityBordersVisible, setCityBordersVisible] = useState(() => readFlag(CITY_BORDERS_STORAGE_KEY, false));
  const [isLegendVisible, setLegendVisible] = useState(() => readFlag(LEGEND_STORAGE_KEY, defaultLegend));
  const toggle = (setter, key) => () => setter((visible) => {
    if (key) writeFlag(key, !visible);
    return !visible;
  });
  return {
    mode,
    setMode,
    areCitiesVisible,
    areUnitsVisible,
    setUnitsVisible,
    unitBranch,
    setUnitBranch,
    areDetailsVisible,
    areCityBordersVisible,
    isLegendVisible,
    toggleCities: toggle(setCitiesVisible, null),
    toggleDetails: toggle(setDetailsVisible, DECOR_STORAGE_KEY),
    toggleCityBorders: toggle(setCityBordersVisible, CITY_BORDERS_STORAGE_KEY),
    toggleLegend: toggle(setLegendVisible, LEGEND_STORAGE_KEY)
  };
}

export default useMapViewPreferences;
