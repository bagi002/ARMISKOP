import {
  MAX_GOALS_PER_STATE,
  isNationalGoalKind,
  resolveNationalGoalLabel
} from '../government/nationalGoalPolicy.js';
import { findActiveGoalScheduleEntry, normalizeGoalSchedule } from '../government/stateGoalSchedulePolicy.js';
import { cleanName, fail } from './mapScenarioNames.js';

// Scenario stateGoals (REQ-SW-686 / REQ-SW-704):
// { "<drzava>": [{ kind, priority, params }] }  — staticno
// ili { "<drzava>": { goals?: [...], goalSchedule?: [{ fromYear, toYear?, goals }] } }

function normalizeGoalParams(kind, raw = {}, knownNames, cityNames) {
  const source = raw && typeof raw === 'object' ? raw : {};
  switch (kind) {
    case 'independence': {
      const confederationName = cleanName(source.confederationName);
      if (confederationName && !knownNames.has(confederationName)) {
        return fail(`Cilj nezavisnosti: konfederacija "${confederationName}" ne postoji.`);
      }
      return { params: confederationName ? { confederationName } : {} };
    }
    case 'unify_with':
    case 'alliance_with': {
      const stateName = cleanName(source.stateName);
      if (!stateName || !knownNames.has(stateName)) {
        return fail(`Cilj ${resolveNationalGoalLabel(kind)}: drzava "${stateName || '?'}" ne postoji.`);
      }
      return { params: { stateName } };
    }
    case 'control_cities': {
      const names = Array.isArray(source.cityNames) ? source.cityNames : [];
      const cityNamesList = [];
      const seen = new Set();
      for (const entry of names) {
        const name = cleanName(entry);
        if (!name) continue;
        if (cityNames instanceof Set && !cityNames.has(name)) {
          return fail(`Cilj kontrole gradova: grad "${name}" ne postoji na mapi.`);
        }
        const key = name.toLocaleLowerCase('sr');
        if (seen.has(key)) continue;
        seen.add(key);
        cityNamesList.push(name);
      }
      if (!cityNamesList.length) return fail('Cilj kontrole gradova trazi bar jedan grad.');
      return { params: { cityNames: cityNamesList } };
    }
    case 'form_state': {
      const formedStateName = cleanName(source.formedStateName);
      const hostStateName = cleanName(source.hostStateName);
      if (!formedStateName || formedStateName.length > 60) {
        return fail('Cilj formiranja drzave trazi ime nove drzave (do 60 znakova).');
      }
      if (!hostStateName || !knownNames.has(hostStateName)) {
        return fail(`Cilj formiranja drzave: host "${hostStateName || '?'}" ne postoji na mapi.`);
      }
      if (knownNames.has(formedStateName)) {
        return fail(`Cilj formiranja drzave: "${formedStateName}" vec postoji kao drzava na mapi.`);
      }
      const params = { formedStateName, hostStateName };
      const focusCities = Array.isArray(source.cityNames) ? source.cityNames : [];
      if (focusCities.length) {
        const cityNamesList = [];
        const seen = new Set();
        for (const entry of focusCities) {
          const name = cleanName(entry);
          if (!name) continue;
          if (cityNames instanceof Set && !cityNames.has(name)) {
            return fail(`Cilj formiranja drzave: grad "${name}" ne postoji na mapi.`);
          }
          const key = name.toLocaleLowerCase('sr');
          if (seen.has(key)) continue;
          seen.add(key);
          cityNamesList.push(name);
        }
        if (cityNamesList.length) params.cityNames = cityNamesList;
      }
      return { params };
    }
    case 'protect_kin':
    case 'status_quo':
    case 'economic_power':
      return { params: {} };
    default:
      return fail(`Nepoznat nacionalni cilj: ${kind}`);
  }
}

function normalizeStateGoalList(rawList, stateName, knownNames, cityNames) {
  if (!Array.isArray(rawList)) return fail(`Scenario: ciljevi drzave "${stateName}" moraju biti lista.`);
  if (rawList.length > MAX_GOALS_PER_STATE) {
    return fail(`Scenario: drzava "${stateName}" moze imati najvise ${MAX_GOALS_PER_STATE} cilja.`);
  }
  const goals = [];
  const usedPriority = new Set();
  rawList.forEach((entry, index) => {
    const kind = cleanName(entry?.kind);
    if (!isNationalGoalKind(kind)) {
      goals.push({ error: `Scenario: "${stateName}" ima nepoznat cilj "${kind || '?'}".` });
      return;
    }
    const priorityRaw = entry?.priority === undefined || entry?.priority === null ? index + 1 : Number(entry.priority);
    if (!Number.isInteger(priorityRaw) || priorityRaw < 1 || priorityRaw > MAX_GOALS_PER_STATE) {
      goals.push({ error: `Scenario: prioritet cilja drzave "${stateName}" mora biti 1-${MAX_GOALS_PER_STATE}.` });
      return;
    }
    if (usedPriority.has(priorityRaw)) {
      goals.push({ error: `Scenario: drzava "${stateName}" ima dupli prioritet ${priorityRaw}.` });
      return;
    }
    usedPriority.add(priorityRaw);
    const params = normalizeGoalParams(kind, entry?.params, knownNames, cityNames);
    if (params.error) {
      goals.push({ error: `Scenario: ${stateName}: ${params.error}` });
      return;
    }
    if ((kind === 'unify_with' || kind === 'alliance_with') && params.params.stateName === stateName) {
      goals.push({ error: `Scenario: ${stateName} ne moze imati cilj ka samoj sebi.` });
      return;
    }
    goals.push({ kind, priority: priorityRaw, params: params.params });
  });
  const firstError = goals.find((entry) => entry.error);
  if (firstError) return firstError;
  return { goals: goals.sort((left, right) => left.priority - right.priority) };
}

function normalizeStateGoalEntry(raw, stateName, knownNames, cityNames, startYear = null) {
  const listFor = (rawList, label) => normalizeStateGoalList(rawList, label, knownNames, cityNames);

  if (Array.isArray(raw)) {
    const normalized = listFor(raw, stateName);
    if (normalized.error) return normalized;
    return { goals: normalized.goals, goalSchedule: [] };
  }
  if (!raw || typeof raw !== 'object') {
    return fail(`Scenario: ciljevi drzave "${stateName}" moraju biti lista ili zapis sa goalSchedule.`);
  }

  const schedule = normalizeGoalSchedule(raw.goalSchedule, (rawList, label) => listFor(rawList, `${stateName}/${label}`));
  if (schedule.error) return { error: `Scenario: ${stateName}: ${schedule.error}` };

  let goals = [];
  if (Array.isArray(raw.goals)) {
    const normalized = listFor(raw.goals, stateName);
    if (normalized.error) return normalized;
    goals = normalized.goals;
  } else if (schedule.schedule.length) {
    const year = Number.isInteger(Number(startYear)) ? Number(startYear) : schedule.schedule[0].fromYear;
    const active = findActiveGoalScheduleEntry(schedule.schedule, year);
    goals = active?.goals ?? schedule.schedule[0].goals;
  }

  if (!goals.length && !schedule.schedule.length) {
    return fail(`Scenario: "${stateName}" nema ciljeva ni rasporeda.`);
  }
  return { goals, goalSchedule: schedule.schedule };
}

function normalizeScenarioStateGoals(raw, knownNames, cityNames = null, startYear = null) {
  if (raw === undefined || raw === null) return { stateGoals: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) return fail('Ciljevi scenarija moraju biti zapis po imenu drzave.');
  const stateGoals = {};
  for (const [stateName, entry] of Object.entries(raw)) {
    if (!knownNames.has(stateName)) return fail(`Scenario: ciljevi za "${stateName}" — drzava ne postoji na mapi.`);
    const normalized = normalizeStateGoalEntry(entry, stateName, knownNames, cityNames, startYear);
    if (normalized.error) return normalized;
    // Bez rasporeda ostaje legacy lista (kompatibilnost sa 1997 i testovima).
    stateGoals[stateName] = normalized.goalSchedule.length
      ? { goals: normalized.goals, goalSchedule: normalized.goalSchedule }
      : normalized.goals;
  }
  return { stateGoals };
}

function pruneScenarioStateGoals(raw, knownNames) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const known = knownNames instanceof Set ? knownNames : new Set(knownNames);
  return Object.fromEntries(Object.entries(raw).filter(([name]) => known.has(name)));
}

// Za apply: vraca listu ciljeva iz zapisa (array legacy ili { goals }).
function flattenStateGoalEntry(entry) {
  if (Array.isArray(entry)) return entry;
  if (entry && Array.isArray(entry.goals)) return entry.goals;
  return [];
}

function scheduleOfStateGoalEntry(entry) {
  if (!entry || Array.isArray(entry)) return [];
  return Array.isArray(entry.goalSchedule) ? entry.goalSchedule : [];
}

export {
  flattenStateGoalEntry,
  normalizeScenarioStateGoals,
  pruneScenarioStateGoals,
  scheduleOfStateGoalEntry
};
