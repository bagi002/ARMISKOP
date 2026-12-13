import { NAME_EVENTS, NAME_EVENT_KEYS, isEntryActive } from './mapScenarioNameSchedule.js';
import { fail } from './mapScenarioNames.js';

// Promjena boje drzave na mapi po godini ili dogadjaju (REQ-SW-743), isti uslovi kao istorijska imena (REQ-SW-709).
// colorSchedule: { "<drzava>": [{ fromYear?, event?, color, note? }] }; color je #rrggbb.
const COLOR_EVENTS = NAME_EVENTS;
const MAX_COLOR_SCHEDULE_ENTRIES = 8;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function normalizeEntry(entry, stateName, index) {
  const label = `Promjena boje "${stateName}", stavka ${index + 1}`;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return fail(`${label} je neispravna.`);
  const color = String(entry.color ?? '').trim().toLowerCase();
  if (!HEX_COLOR.test(color)) return fail(`${label}: boja mora biti u formatu #rrggbb.`);
  const result = { color };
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
  if (typeof entry.note === 'string' && entry.note.trim()) result.note = entry.note.trim().slice(0, 160);
  return { entry: result };
}

function normalizeScenarioColorSchedules(raw, knownNames) {
  if (raw === undefined || raw === null) return { colorSchedule: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) return fail('Promjene boje moraju biti zapis po imenu drzave.');
  const colorSchedule = {};
  for (const [stateName, list] of Object.entries(raw)) {
    if (!knownNames.has(stateName)) return fail(`Promjena boje za nepostojecu drzavu "${stateName}".`);
    if (!Array.isArray(list)) return fail(`Promjene boje drzave "${stateName}" moraju biti lista.`);
    if (list.length > MAX_COLOR_SCHEDULE_ENTRIES) return fail(`Drzava "${stateName}" ima najvise ${MAX_COLOR_SCHEDULE_ENTRIES} promjena boje.`);
    const entries = [];
    for (const [index, item] of list.entries()) {
      const normalized = normalizeEntry(item, stateName, index);
      if (normalized.error) return normalized;
      entries.push(normalized.entry);
    }
    if (entries.length) colorSchedule[stateName] = entries;
  }
  return { colorSchedule };
}

function pruneScenarioColorSchedules(raw, known) {
  return Object.fromEntries(Object.entries(raw ?? {}).filter(([name, list]) => known.has(name) && Array.isArray(list) && list.length));
}

// Boja: zadnja vazeca stavka po redu (bez nje boja sa starta); facts kao kod imena.
function resolveScheduledStateColor({ baseColor, schedule = [], facts }) {
  const active = schedule.filter((entry) => isEntryActive(entry, facts)).pop() ?? null;
  return { color: active?.color ?? baseColor ?? null, entry: active };
}

// Boja je i dalje "od rasporeda" samo ako je jednaka zadnjoj boji koju je raspored upisao (appliedColor);
// svaka druga boja je rucni izbor igraca, pa i kada je ista kao neka boja iz rasporeda.
function isScheduleOwnedColor(current, appliedColor) {
  const normalized = (value) => (value ? String(value).toLowerCase() : null);
  return normalized(current) === normalized(appliedColor);
}

export {
  COLOR_EVENTS,
  MAX_COLOR_SCHEDULE_ENTRIES,
  isScheduleOwnedColor,
  normalizeScenarioColorSchedules,
  pruneScenarioColorSchedules,
  resolveScheduledStateColor
};
