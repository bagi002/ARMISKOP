import { INDEPENDENCE_DESIRE, POWER_BIAS, normalizeMemberStance } from './memberStancePolicy.js';

// Scenario timeline stava clanice (REQ-SW-670): rasponi godina sa ciljnim powerBias / independenceDesire.
// Vazi samo dok AI vodi clanicu; igrac (i GM rucno) zadrzava svoje ciljeve.
// Prelaz je postepen: svaki potez stav se pomjera ka cilju aktivnog raspona najvise za STANCE_SCHEDULE_STEP.
// Van svih raspona raspored ne forsira nista (vazi drift iz interakcija, REQ-SW-669).

const STANCE_SCHEDULE_STEP = Object.freeze({ powerBias: 3, independenceDesire: 3 });
const MAX_SCHEDULE_ENTRIES = 12;
const YEAR_RANGE = Object.freeze({ min: 1, max: 9999 });

function readYear(value, label) {
  if (value === undefined || value === null || value === '') return { year: null };
  const year = Number(value);
  if (!Number.isInteger(year) || year < YEAR_RANGE.min || year > YEAR_RANGE.max) {
    return { error: `${label} mora biti cijela godina.` };
  }
  return { year };
}

function readTarget(entry, key, range) {
  if (entry[key] === undefined || entry[key] === null) return { value: null };
  const value = Number(entry[key]);
  if (!Number.isFinite(value) || value < range.min || value > range.max) {
    return { error: `${key} mora biti od ${range.min} do ${range.max}.` };
  }
  return { value: Math.round(value) };
}

function normalizeEntry(entry, index) {
  const label = `Raspored stava, raspon ${index + 1}`;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return { error: `${label} je neispravan.` };
  const from = readYear(entry.fromYear, `${label}: fromYear`);
  if (from.error) return from;
  const to = readYear(entry.toYear, `${label}: toYear`);
  if (to.error) return to;
  if (from.year === null) return { error: `${label}: fromYear je obavezan.` };
  if (to.year !== null && to.year < from.year) return { error: `${label}: toYear je prije fromYear.` };
  const bias = readTarget(entry, 'powerBias', POWER_BIAS);
  if (bias.error) return { error: `${label}: ${bias.error}` };
  const desire = readTarget(entry, 'independenceDesire', INDEPENDENCE_DESIRE);
  if (desire.error) return { error: `${label}: ${desire.error}` };
  if (bias.value === null && desire.value === null) {
    return { error: `${label}: zadaj powerBias i/ili independenceDesire.` };
  }
  const normalized = { fromYear: from.year, toYear: to.year };
  if (bias.value !== null) normalized.powerBias = bias.value;
  if (desire.value !== null) normalized.independenceDesire = desire.value;
  if (typeof entry.note === 'string' && entry.note.trim()) normalized.note = entry.note.trim().slice(0, 160);
  return { entry: normalized };
}

function overlaps(left, right) {
  const leftEnd = left.toYear ?? YEAR_RANGE.max;
  const rightEnd = right.toYear ?? YEAR_RANGE.max;
  return left.fromYear <= rightEnd && right.fromYear <= leftEnd;
}

// Vraca { schedule } (sortiran, bez preklapanja) ili { error }.
function normalizeStanceSchedule(raw) {
  if (raw === undefined || raw === null) return { schedule: [] };
  if (!Array.isArray(raw)) return { error: 'Raspored stava članice mora biti lista raspona godina.' };
  if (raw.length > MAX_SCHEDULE_ENTRIES) return { error: `Raspored stava ima najviše ${MAX_SCHEDULE_ENTRIES} raspona.` };
  const schedule = [];
  for (const [index, entry] of raw.entries()) {
    const result = normalizeEntry(entry, index);
    if (result.error) return result;
    schedule.push(result.entry);
  }
  schedule.sort((left, right) => left.fromYear - right.fromYear);
  for (let index = 1; index < schedule.length; index += 1) {
    if (overlaps(schedule[index - 1], schedule[index])) {
      return { error: `Raspored stava: rasponi od ${schedule[index - 1].fromYear} i ${schedule[index].fromYear} se preklapaju.` };
    }
  }
  return { schedule };
}

function parseStoredSchedule(text) {
  if (!text) return [];
  try {
    return normalizeStanceSchedule(JSON.parse(text)).schedule ?? [];
  } catch {
    return [];
  }
}

function findActiveScheduleEntry(schedule, year) {
  const value = Number(year);
  if (!Number.isFinite(value)) return null;
  return (schedule ?? []).find((entry) => entry.fromYear <= value
    && (entry.toYear === null || entry.toYear === undefined || value <= entry.toYear)) ?? null;
}

function stepToward(current, target, maxStep) {
  if (target === undefined || target === null) return current;
  const diff = target - current;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

// Jedan potez rasporeda: { changed, before, after, entry } ili { changed: false, entry: null }.
function advanceStanceBySchedule(current, schedule, year, step = STANCE_SCHEDULE_STEP) {
  const before = normalizeMemberStance(current).stance;
  const entry = findActiveScheduleEntry(schedule, year);
  if (!entry) return { changed: false, before, after: before, entry: null };
  const after = normalizeMemberStance({
    powerBias: stepToward(before.powerBias, entry.powerBias, step.powerBias),
    independenceDesire: stepToward(before.independenceDesire, entry.independenceDesire, step.independenceDesire)
  }).stance;
  return {
    changed: after.powerBias !== before.powerBias || after.independenceDesire !== before.independenceDesire,
    before,
    after,
    entry
  };
}

// Pocetni stav pri startu / popravci partije: cilj aktivnog raspona odmah (bez postepenog prelaza).
function scheduleStanceAt(current, schedule, year) {
  const before = normalizeMemberStance(current).stance;
  const entry = findActiveScheduleEntry(schedule, year);
  if (!entry) return before;
  return normalizeMemberStance({
    powerBias: entry.powerBias ?? before.powerBias,
    independenceDesire: entry.independenceDesire ?? before.independenceDesire
  }).stance;
}

function describeScheduleEntry(entry) {
  const years = entry.toYear ? `${entry.fromYear}–${entry.toYear}` : `od ${entry.fromYear}`;
  const parts = [];
  if (entry.powerBias !== undefined) parts.push(entry.powerBias >= 0 ? `KF +${entry.powerBias}` : `republika ${entry.powerBias}`);
  if (entry.independenceDesire !== undefined) parts.push(`nezavisnost ${entry.independenceDesire}%`);
  return `${years}: ${parts.join(' · ')}`;
}

export {
  MAX_SCHEDULE_ENTRIES,
  STANCE_SCHEDULE_STEP,
  advanceStanceBySchedule,
  describeScheduleEntry,
  findActiveScheduleEntry,
  normalizeStanceSchedule,
  parseStoredSchedule,
  scheduleStanceAt
};
