import { cleanName, fail } from './mapScenarioNames.js';

// Istorijska promjena imena drzave (i njene vojske) po godini ili dogadjaju (REQ-SW-709).
// nameSchedule: { "<drzava>": [{ fromYear?, event?, name, armyName?, note? }] }
const NAME_EVENTS = Object.freeze([
  { key: 'independence', label: 'Izlazak iz konfederacije' },
  { key: 'confederation_membership', label: 'Članstvo u konfederaciji' },
  { key: 'federation_rump', label: 'Federacija sa najvise 2 clanice' }
]);
const NAME_EVENT_KEYS = new Set(NAME_EVENTS.map((entry) => entry.key));
const FEDERATION_RUMP_MAX_MEMBERS = 2;
const MAX_NAME_SCHEDULE_ENTRIES = 8;
const MAX_SCHEDULED_NAME = 80;

function normalizeEntry(entry, stateName, index) {
  const label = `Promjena imena "${stateName}", stavka ${index + 1}`;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return fail(`${label} je neispravna.`);
  const name = cleanName(entry.name);
  if (!name || name.length > MAX_SCHEDULED_NAME) return fail(`${label}: novo ime mora imati 1-${MAX_SCHEDULED_NAME} znakova.`);
  const result = { name };
  if (entry.fromYear !== undefined && entry.fromYear !== null && entry.fromYear !== '') {
    const year = Number(entry.fromYear);
    if (!Number.isInteger(year) || year < 1 || year > 9999) return fail(`${label}: godina mora biti cijeli broj.`);
    result.fromYear = year;
  }
  if (entry.event !== undefined && entry.event !== null && entry.event !== '') {
    if (!NAME_EVENT_KEYS.has(entry.event)) return fail(`${label}: nepoznat dogadjaj "${entry.event}".`);
    result.event = entry.event;
  }
  if (result.fromYear === undefined && result.event === undefined) return fail(`${label}: treba godina ili dogadjaj.`);
  const armyName = cleanName(entry.armyName);
  if (armyName) {
    if (armyName.length > MAX_SCHEDULED_NAME) return fail(`${label}: ime vojske je predugo.`);
    result.armyName = armyName;
  }
  if (typeof entry.note === 'string' && entry.note.trim()) result.note = entry.note.trim().slice(0, 160);
  return { entry: result };
}

function normalizeScenarioNameSchedules(raw, knownNames) {
  if (raw === undefined || raw === null) return { nameSchedule: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) return fail('Promjene imena moraju biti zapis po imenu drzave.');
  const nameSchedule = {};
  for (const [stateName, list] of Object.entries(raw)) {
    if (!knownNames.has(stateName)) return fail(`Promjena imena za nepostojecu drzavu "${stateName}".`);
    if (!Array.isArray(list)) return fail(`Promjene imena drzave "${stateName}" moraju biti lista.`);
    if (list.length > MAX_NAME_SCHEDULE_ENTRIES) return fail(`Drzava "${stateName}" ima najvise ${MAX_NAME_SCHEDULE_ENTRIES} promjena imena.`);
    const entries = [];
    for (const [index, item] of list.entries()) {
      const normalized = normalizeEntry(item, stateName, index);
      if (normalized.error) return normalized;
      entries.push(normalized.entry);
    }
    if (entries.length) nameSchedule[stateName] = entries;
  }
  return { nameSchedule };
}

function pruneScenarioNameSchedules(raw, known) {
  return Object.fromEntries(Object.entries(raw ?? {}).filter(([name, list]) => known.has(name) && Array.isArray(list) && list.length));
}

// facts: { year, leftConfederation: bool, isConfederationMember: bool, federationMembers: number | null }.
function isEntryActive(entry, facts) {
  if (entry.fromYear !== undefined && Number(facts.year) < entry.fromYear) return false;
  if (entry.event === 'independence' && !facts.leftConfederation) return false;
  if (entry.event === 'confederation_membership' && !facts.isConfederationMember) return false;
  if (entry.event === 'federation_rump') {
    if (facts.federationMembers === null || facts.federationMembers === undefined) return false;
    if (facts.federationMembers > FEDERATION_RUMP_MAX_MEMBERS) return false;
  }
  return true;
}

// Ime: zadnja vazeca stavka po redu (bez nje ime sa starta). Vojska: zadnja vazeca stavka koja nosi armyName
// (null = ime vojske se ne dira).
function resolveScheduledStateName({ baseName, schedule = [], facts }) {
  let active = null;
  let armyName = null;
  schedule.forEach((entry) => {
    if (!isEntryActive(entry, facts)) return;
    active = entry;
    if (entry.armyName) armyName = entry.armyName;
  });
  return { name: active?.name ?? baseName, armyName, entry: active };
}

// Ime koje je dao raspored ili scenario: samo takvo se automatski mijenja (rucno ime igraca ostaje).
function isScheduleOwnedName(current, baseName, schedule = []) {
  return current === baseName || schedule.some((entry) => entry.name === current);
}

// Imena vojske koja je dao scenario ili raspored (REQ-SW-709, REQ-SW-750): imena iz armyNames, armyName stavki
// i genericko "Vojska <ime>" za ime sa starta, trenutno ime i svako ime iz rasporeda (AI ga daje kada scenario
// nema planirano ime). Samo vojska sa takvim imenom se automatski preimenuje; rucno ime igraca ostaje.
function scheduleOwnedArmyNames({ baseName, currentName, baseArmyNames = [], schedule = [] }) {
  const stateNames = [baseName, currentName, ...schedule.map((entry) => entry.name)].filter(Boolean);
  return new Set([
    ...baseArmyNames,
    ...schedule.map((entry) => entry.armyName).filter(Boolean),
    ...stateNames.map((name) => `Vojska ${name}`)
  ]);
}

export {
  FEDERATION_RUMP_MAX_MEMBERS,
  NAME_EVENTS,
  NAME_EVENT_KEYS,
  isEntryActive,
  isScheduleOwnedName,
  normalizeScenarioNameSchedules,
  pruneScenarioNameSchedules,
  resolveScheduledStateName,
  scheduleOwnedArmyNames
};
