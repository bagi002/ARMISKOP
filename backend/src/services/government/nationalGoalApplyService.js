import { all } from '../../config/database.js';
import { replaceStateGoals } from '../../repositories/government/nationalGoalRepository.js';

// Sije nacionalne ciljeve iz scenarija (REQ-SW-686): imena -> id-jevi; za unify_with dodaje avoid ka KF domacinu.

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
  // formedStateName ostaje string — completion poredi po imenu kada se drzava pojavi.
  return params;
}

async function applyScenarioStateGoals(simulation, scenario) {
  const stateGoals = scenario?.stateGoals ?? {};
  if (!Object.keys(stateGoals).length) return;
  const idsByName = new Map(simulation.states.map((state) => [state.name, Number(state.id)]));
  const cityIdsByName = await loadCityNameIds(simulation.id);
  const memberHost = await loadMemberHostMap(simulation.id);
  for (const [name, goals] of Object.entries(stateGoals)) {
    const stateId = idsByName.get(name);
    if (!stateId) continue;
    const resolved = goals.map((goal) => ({
      kind: goal.kind,
      priority: goal.priority,
      params: resolveGoalParams(goal, idsByName, cityIdsByName, memberHost)
    }));
    await replaceStateGoals(simulation.id, stateId, resolved);
  }
}

export { applyScenarioStateGoals };
