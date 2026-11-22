import { useState } from 'react';

const LEGEND_STORAGE_KEY = 'armiskop.mapLegendVisible';
const DECOR_STORAGE_KEY = 'armiskop.mapDecorVisible';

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

// Prikaz mape (REQ-SW-586): legenda i detalji se pamte; gradovi i nacin prikaza vaze do izlaska sa mape.
function useMapViewPreferences() {
  const [mode, setMode] = useState('states');
  const [areCitiesVisible, setCitiesVisible] = useState(true);
  const [areDetailsVisible, setDetailsVisible] = useState(() => readFlag(DECOR_STORAGE_KEY));
  const [isLegendVisible, setLegendVisible] = useState(() => readFlag(LEGEND_STORAGE_KEY));
  const toggle = (setter, key) => () => setter((visible) => {
    if (key) writeFlag(key, !visible);
    return !visible;
  });
  return {
    mode,
    setMode,
    areCitiesVisible,
    areDetailsVisible,
    isLegendVisible,
    toggleCities: toggle(setCitiesVisible, null),
    toggleDetails: toggle(setDetailsVisible, DECOR_STORAGE_KEY),
    toggleLegend: toggle(setLegendVisible, LEGEND_STORAGE_KEY)
  };
}

export default useMapViewPreferences;
