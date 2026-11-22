// Planirana imena vojski i jednaka pocetna infrastruktura u scenariju mape (REQ-SW-608).
const MAX_SCENARIO_ARMY_NAME = 60;
const MAX_SCENARIO_ARMY_NAMES_PER_STATE = 12;
const STARTING_INFRASTRUCTURE_MIN = 0;
const STARTING_INFRASTRUCTURE_MAX = 200;
const DEFAULT_EQUAL_STARTING_INFRASTRUCTURE = 50;

function fail(message) {
  return { error: message };
}

function cleanName(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

// Imena za kasnije formiranje vojski; ne kreiraju zapise pri startu.
function normalizeArmyNames(raw, knownNames) {
  if (raw === undefined || raw === null) return { armyNames: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) return fail('Imena vojski scenarija moraju biti zapis po imenu drzave.');
  const armyNames = {};
  const usedNames = new Set();
  for (const [stateName, list] of Object.entries(raw)) {
    if (!knownNames.has(stateName)) return fail(`Scenario: imena vojski za nepostojecu drzavu "${stateName}".`);
    if (!Array.isArray(list)) return fail(`Scenario: imena vojski drzave "${stateName}" moraju biti lista.`);
    if (list.length > MAX_SCENARIO_ARMY_NAMES_PER_STATE) {
      return fail(`Scenario: drzava "${stateName}" moze imati najvise ${MAX_SCENARIO_ARMY_NAMES_PER_STATE} imena vojski.`);
    }
    armyNames[stateName] = [];
    for (const entry of list) {
      const name = cleanName(entry);
      if (!name || name.length > MAX_SCENARIO_ARMY_NAME) {
        return fail(`Scenario: ime vojske drzave "${stateName}" mora biti do ${MAX_SCENARIO_ARMY_NAME} znakova.`);
      }
      const key = name.toLocaleLowerCase('sr');
      if (usedNames.has(key)) return fail(`Scenario: planirano ime vojske "${name}" se ponavlja.`);
      usedNames.add(key);
      armyNames[stateName].push(name);
    }
  }
  return { armyNames };
}

function normalizeStartingInfrastructure(raw) {
  if (raw === undefined || raw === null) return { startingInfrastructure: null };
  const value = Number(raw);
  if (!Number.isInteger(value) || value < STARTING_INFRASTRUCTURE_MIN || value > STARTING_INFRASTRUCTURE_MAX) {
    return fail(`Scenario: pocetna infrastruktura mora biti cijeli broj ${STARTING_INFRASTRUCTURE_MIN}-${STARTING_INFRASTRUCTURE_MAX}.`);
  }
  return { startingInfrastructure: value };
}

export {
  DEFAULT_EQUAL_STARTING_INFRASTRUCTURE,
  MAX_SCENARIO_ARMY_NAME,
  MAX_SCENARIO_ARMY_NAMES_PER_STATE,
  STARTING_INFRASTRUCTURE_MAX,
  STARTING_INFRASTRUCTURE_MIN,
  cleanName,
  fail,
  normalizeArmyNames,
  normalizeStartingInfrastructure
};
