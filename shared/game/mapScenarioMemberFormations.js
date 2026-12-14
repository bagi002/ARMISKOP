import { cleanName, fail } from './mapScenarioNames.js';

// Dodatne formacije clanice konfederacije (REQ-SW-751): { "<drzava sa starta>": [{ name, minSoldierLimit }] }.
// Formacija se otvara kada KF clanici dozvoljava vojsku i limit vojnika je bar minSoldierLimit (prazan limit = sve).
// Osnovna formacija (milicija / TO) dolazi iz armyNames i nameSchedule i nije u ovoj listi.
const MAX_MEMBER_FORMATIONS = 6;
const MAX_FORMATION_NAME = 80;
const MAX_FORMATION_LIMIT = 100000;

function normalizeFormation(entry, stateName, index) {
  const label = `Formacija "${stateName}", stavka ${index + 1}`;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return fail(`${label} je neispravna.`);
  const name = cleanName(entry.name);
  if (!name || name.length > MAX_FORMATION_NAME) return fail(`${label}: ime mora imati 1-${MAX_FORMATION_NAME} znakova.`);
  const minSoldierLimit = Number(entry.minSoldierLimit ?? 0);
  if (!Number.isInteger(minSoldierLimit) || minSoldierLimit < 0 || minSoldierLimit > MAX_FORMATION_LIMIT) {
    return fail(`${label}: minSoldierLimit je cijeli broj od 0 do ${MAX_FORMATION_LIMIT}.`);
  }
  return { entry: { name, minSoldierLimit } };
}

function normalizeScenarioMemberFormations(raw, knownNames) {
  if (raw === undefined || raw === null) return { memberFormations: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) return fail('Formacije clanica moraju biti zapis po imenu drzave.');
  const memberFormations = {};
  for (const [stateName, list] of Object.entries(raw)) {
    if (!knownNames.has(stateName)) return fail(`Formacije za nepostojecu drzavu "${stateName}".`);
    if (!Array.isArray(list) || list.length > MAX_MEMBER_FORMATIONS) {
      return fail(`Formacije drzave "${stateName}" su lista od najvise ${MAX_MEMBER_FORMATIONS} stavki.`);
    }
    const entries = [];
    for (const [index, item] of list.entries()) {
      const normalized = normalizeFormation(item, stateName, index);
      if (normalized.error) return normalized;
      entries.push(normalized.entry);
    }
    if (entries.length) memberFormations[stateName] = entries;
  }
  return { memberFormations };
}

function pruneScenarioMemberFormations(raw, known) {
  return Object.fromEntries(Object.entries(raw ?? {}).filter(([name, list]) => known.has(name) && Array.isArray(list) && list.length));
}

export { MAX_MEMBER_FORMATIONS, normalizeScenarioMemberFormations, pruneScenarioMemberFormations };
