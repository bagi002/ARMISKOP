import { COLOR_EVENTS } from '../../../shared/game/mapScenarioColorSchedule.js';

// UI helperi za promjenu boje drzave u Scenario koraku (REQ-SW-743).
const DEFAULT_NEW_COLOR = '#2aa198';

function listColorChanges(scenario, stateName) {
  const list = scenario?.colorSchedule?.[stateName];
  return Array.isArray(list) ? list : [];
}

function withColorChanges(scenario, stateName, list) {
  const colorSchedule = { ...(scenario?.colorSchedule ?? {}) };
  if (list.length) colorSchedule[stateName] = list;
  else delete colorSchedule[stateName];
  return { ...(scenario ?? {}), colorSchedule };
}

function addColorChange(scenario, stateName, startYear) {
  const list = listColorChanges(scenario, stateName);
  const lastYear = [...list].reverse().find((entry) => entry.fromYear != null)?.fromYear;
  const fromYear = lastYear != null ? lastYear + 1 : (Number(startYear) || 1950) + 1;
  return withColorChanges(scenario, stateName, [...list, { fromYear, color: DEFAULT_NEW_COLOR }]);
}

// Prazno polje uklanja kljuc (fromYear, event, note), da validacija ne vidi prazne vrijednosti.
function updateColorChange(scenario, stateName, index, patch) {
  const list = listColorChanges(scenario, stateName).map((entry, position) => {
    if (position !== index) return entry;
    const next = { ...entry, ...patch };
    Object.keys(patch).forEach((key) => {
      if (next[key] === '' || next[key] === null || next[key] === undefined) delete next[key];
    });
    return next;
  });
  return withColorChanges(scenario, stateName, list);
}

function removeColorChange(scenario, stateName, index) {
  return withColorChanges(scenario, stateName, listColorChanges(scenario, stateName).filter((_, position) => position !== index));
}

function colorEventOptions() {
  return COLOR_EVENTS.map((entry) => ({ value: entry.key, label: entry.label }));
}

export { addColorChange, colorEventOptions, listColorChanges, removeColorChange, updateColorChange, withColorChanges };
