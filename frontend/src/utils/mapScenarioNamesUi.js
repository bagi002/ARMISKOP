import { NAME_EVENTS } from '../../../shared/game/mapScenarioNameSchedule.js';

// UI helperi za istorijska imena drzave u Scenario koraku (REQ-SW-709).
function listNameChanges(scenario, stateName) {
  const list = scenario?.nameSchedule?.[stateName];
  return Array.isArray(list) ? list : [];
}

function withNameChanges(scenario, stateName, list) {
  const nameSchedule = { ...(scenario?.nameSchedule ?? {}) };
  if (list.length) nameSchedule[stateName] = list;
  else delete nameSchedule[stateName];
  return { ...(scenario ?? {}), nameSchedule };
}

function addNameChange(scenario, stateName, startYear) {
  const list = listNameChanges(scenario, stateName);
  const lastYear = [...list].reverse().find((entry) => entry.fromYear != null)?.fromYear;
  const fromYear = lastYear != null ? lastYear + 1 : (Number(startYear) || 1950) + 1;
  return withNameChanges(scenario, stateName, [...list, { fromYear, name: '' }]);
}

// Prazno polje uklanja kljuc (fromYear, event, armyName, note), da validacija ne vidi prazne vrijednosti.
function updateNameChange(scenario, stateName, index, patch) {
  const list = listNameChanges(scenario, stateName).map((entry, position) => {
    if (position !== index) return entry;
    const next = { ...entry, ...patch };
    Object.keys(patch).forEach((key) => {
      if (next[key] === '' || next[key] === null || next[key] === undefined) delete next[key];
    });
    return next;
  });
  return withNameChanges(scenario, stateName, list);
}

function removeNameChange(scenario, stateName, index) {
  return withNameChanges(scenario, stateName, listNameChanges(scenario, stateName).filter((_, position) => position !== index));
}

function nameEventOptions() {
  return NAME_EVENTS.map((entry) => ({ value: entry.key, label: entry.label }));
}

export { addNameChange, listNameChanges, nameEventOptions, removeNameChange, updateNameChange, withNameChanges };
