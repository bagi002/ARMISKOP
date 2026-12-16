import { all } from '../../config/database.js';
import {
  flattenStateGoalEntry,
  scheduleOfStateGoalEntry
} from '../../../../shared/game/mapScenarioStateGoals.js';
import { findActiveGoalScheduleEntry } from '../../../../shared/government/stateGoalSchedulePolicy.js';
import {
  replaceStateGoals,
  saveStateGoalSchedule
} from '../../repositories/government/nationalGoalRepository.js';

// Sije nacionalne ciljeve iz scenarija (REQ-SW-686 / REQ-SW-704): imena -> id-jevi; raspored po godinama.

async function loadCityNameIds(simulationId) {
  const rows = await all(
    'SELECT id, name FROM simulation_cities WHERE simulation_id = ?;',
    [simulationId]
  );
  return new Map(rows.map((row) => [row.name, Number(row.id)]));
}

async function loadMemberHostMap(simulationId) {
  const rows = await all(
    `SELECT member_state_id, confederation_state_id
     FROM simulation_confederation_members
     WHERE simulation_id = ?;`,
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.member_state_id), Number(row.confederation_state_id)]));
}

function resolveGoalParams(goal, idsByName, cityIdsByName, memberHost) {
  const params = { ...(goal.params ?? {}) };
  if (params.stateName) {
    const targetStateId = idsByName.get(params.stateName);
    if (targetStateId) {
      params.targetStateId = targetStateId;
      const hostId = memberHost.get(targetStateId);
      if (hostId) {
        params.hostConfederationId = hostId;
        params.avoidStateIds = [hostId];
      }
    }
    delete params.stateName;
  }
  if (params.hostStateName) {
    const hostStateId = idsByName.get(params.hostStateName);
    if (hostStateId) params.hostStateId = hostStateId;
    delete params.hostStateName;
  }
  if (params.confederationName) {
    const confederationId = idsByName.get(params.confederationName);
    if (confederationId) params.confederationId = confederationId;
    delete params.confederationName;
  }
  if (Array.isArray(params.cityNames)) {
    params.cityIds = params.cityNames
      .map((name) => cityIdsByName.get(name))
      .filter((id) => Number.isInteger(id) && id > 0);
    delete params.cityNames;
  }
  return params;
}

function resolveGoalList(goals, idsByName, cityIdsByName, memberHost) {
  return (goals ?? []).map((goal) => ({
    kind: goal.kind,
    priority: goal.priority,
    params: resolveGoalParams(goal, idsByName, cityIdsByName, memberHost)
  }));
}

function resolveScheduleForStorage(schedule, idsByName, cityIdsByName, memberHost) {
  return (schedule ?? []).map((band) => ({
    fromYear: band.fromYear,
    toYear: band.toYear ?? null,
    ...(band.note ? { note: band.note } : {}),
    goals: resolveGoalList(band.goals, idsByName, cityIdsByName, memberHost)
  }));
}

async function applyScenarioStateGoals(simulation, scenario) {
  const stateGoals = scenario?.stateGoals ?? {};
  if (!Object.keys(stateGoals).length) return;
  const idsByName = new Map(simulation.states.map((state) => [state.name, Number(state.id)]));
  const cityIdsByName = await loadCityNameIds(simulation.id);
  const memberHost = await loadMemberHostMap(simulation.id);
  const startYear = Number(simulation.startYear ?? simulation.currentYear ?? 1950);

  for (const [name, entry] of Object.entries(stateGoals)) {
    const stateId = idsByName.get(name);
    if (!stateId) continue;
    const schedule = scheduleOfStateGoalEntry(entry);
    const storedSchedule = resolveScheduleForStorage(schedule, idsByName, cityIdsByName, memberHost);
    await saveStateGoalSchedule(simulation.id, stateId, storedSchedule);

    const activeBand = storedSchedule.length
      ? findActiveGoalScheduleEntry(storedSchedule, startYear)
      : null;
    const goals = activeBand?.goals ?? resolveGoalList(
      flattenStateGoalEntry(entry),
      idsByName,
      cityIdsByName,
      memberHost
    );
    await replaceStateGoals(simulation.id, stateId, goals);
  }
}

export { applyScenarioStateGoals, resolveGoalList, resolveGoalParams };
