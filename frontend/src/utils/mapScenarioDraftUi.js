import { emptyMapScenario, pruneMapScenario } from '../../../shared/game/mapScenario.js';
import { renameInGoalEntry } from './mapScenarioGoalRename.js';

// Nacrt scenarija u editoru mapa (REQ-SW-607): vojske po imenu drzave + helperi za KF udio.
const emptyScenario = () => emptyMapScenario();

function listScenarioTargets(statesForSubmit) {
  const targets = [];
  (statesForSubmit ?? []).forEach((state, stateIndex) => {
    const name = String(state.name ?? '').trim();
    if (!name) return;
    targets.push({
      name,
      kind: state.type === 'confederation' ? 'confederation' : 'state',
      stateIndex
    });
    if (state.type !== 'confederation') return;
    (state.memberStates ?? []).forEach((member, memberIndex) => {
      const memberName = String(member.name ?? '').trim();
      if (!memberName) return;
      targets.push({
        name: memberName,
        kind: 'member',
        confederationName: name,
        stateIndex,
        memberIndex,
        contributionPercent: member.contributionPercent ?? ''
      });
    });
  });
  return targets;
}

function listScenarioStateNames(statesForSubmit) {
  return listScenarioTargets(statesForSubmit).map((entry) => entry.name);
}

function resolveArmyMode(scenario, stateName) {
  if (!scenario?.armies || !Object.prototype.hasOwnProperty.call(scenario.armies, stateName)) return 'default';
  return scenario.armies[stateName].length ? 'custom' : 'none';
}

function listArmies(scenario, stateName) {
  return Array.isArray(scenario?.armies?.[stateName]) ? scenario.armies[stateName] : [];
}

function withArmies(scenario, stateName, list) {
  const base = scenario && typeof scenario === 'object' ? scenario : emptyScenario();
  return {
    ...base,
    armies: { ...(base.armies ?? {}), [stateName]: list },
    relations: base.relations ?? [],
    treaties: base.treaties ?? []
  };
}

function setArmyMode(scenario, stateName, mode) {
  const base = scenario && typeof scenario === 'object' ? scenario : emptyScenario();
  const armies = { ...(base.armies ?? {}) };
  if (mode === 'default') {
    delete armies[stateName];
  } else if (mode === 'none') {
    armies[stateName] = [];
  } else if (!Array.isArray(armies[stateName]) || armies[stateName].length === 0) {
    armies[stateName] = [{ name: `Vojska ${stateName}` }];
  }
  return { ...base, armies, relations: base.relations ?? [], treaties: base.treaties ?? [] };
}

function updateArmyField(scenario, stateName, index, field, value) {
  const list = listArmies(scenario, stateName).map((army, position) => {
    if (position !== index) return army;
    if (field === 'budgetSharePercent') {
      const next = { ...army };
      if (value === '' || value === null || value === undefined) delete next.budgetSharePercent;
      else next.budgetSharePercent = value;
      return next;
    }
    return { ...army, [field]: value };
  });
  return withArmies(scenario, stateName, list);
}

function addArmy(scenario, stateName) {
  const list = [...listArmies(scenario, stateName), { name: '' }];
  return withArmies(scenario, stateName, list);
}

function removeArmy(scenario, stateName, index) {
  return withArmies(scenario, stateName, listArmies(scenario, stateName).filter((_, position) => position !== index));
}

function renameScenarioStateKey(scenario, oldName, newName) {
  if (!scenario || !oldName || !newName || oldName === newName) return scenario ?? emptyScenario();
  const armies = { ...(scenario.armies ?? {}) };
  if (Object.prototype.hasOwnProperty.call(armies, oldName)) {
    armies[newName] = armies[oldName];
    delete armies[oldName];
  }
  const armyNames = { ...(scenario.armyNames ?? {}) };
  if (Object.prototype.hasOwnProperty.call(armyNames, oldName)) {
    armyNames[newName] = armyNames[oldName];
    delete armyNames[oldName];
  }
  const remap = (entry) => ({
    ...entry,
    a: entry.a === oldName ? newName : entry.a,
    b: entry.b === oldName ? newName : entry.b
  });
  const next = {
    ...scenario,
    armies,
    armyNames,
    relations: (scenario.relations ?? []).map(remap),
    treaties: (scenario.treaties ?? []).map(remap)
  };
  if (scenario.startingInfrastructure !== undefined && scenario.startingInfrastructure !== null) {
    next.startingInfrastructure = scenario.startingInfrastructure;
  }
  // Pravila konfederacije prate preimenovanu clanicu (REQ-SW-611).
  if (scenario.confederationRules) {
    next.confederationRules = Object.fromEntries(Object.entries(scenario.confederationRules)
      .map(([name, rules]) => [name === oldName ? newName : name, rules]));
  }
  if (scenario.stateNationalities && Object.prototype.hasOwnProperty.call(scenario.stateNationalities, oldName)) {
    const { [oldName]: titular, ...others } = scenario.stateNationalities;
    next.stateNationalities = { ...others, [newName]: titular };
  }
  // Istorijska imena prate preimenovanu drzavu (REQ-SW-709).
  if (scenario.nameSchedule && Object.prototype.hasOwnProperty.call(scenario.nameSchedule, oldName)) {
    const { [oldName]: names, ...others } = scenario.nameSchedule;
    next.nameSchedule = { ...others, [newName]: names };
  } else if (scenario.nameSchedule) {
    next.nameSchedule = scenario.nameSchedule;
  }
  // Promjene boje prate preimenovanu drzavu (REQ-SW-743).
  if (scenario.colorSchedule && Object.prototype.hasOwnProperty.call(scenario.colorSchedule, oldName)) {
    const { [oldName]: colors, ...others } = scenario.colorSchedule;
    next.colorSchedule = { ...others, [newName]: colors };
  } else if (scenario.colorSchedule) {
    next.colorSchedule = scenario.colorSchedule;
  }
  if (scenario.stateGoals) {
    const stateGoals = { ...scenario.stateGoals };
    if (Object.prototype.hasOwnProperty.call(stateGoals, oldName)) {
      stateGoals[newName] = stateGoals[oldName];
      delete stateGoals[oldName];
    }
    // Lista ili zapis sa rasporedom (REQ-SW-704): oba formata, i drzava domacin form_state.
    for (const [owner, entry] of Object.entries(stateGoals)) {
      stateGoals[owner] = renameInGoalEntry(entry, oldName, newName);
    }
    next.stateGoals = stateGoals;
  }
  return next;
}

function syncScenarioToStates(scenario, statesForSubmit) {
  const names = listScenarioStateNames(statesForSubmit);
  return pruneMapScenario(scenario ?? emptyScenario(), names) ?? emptyScenario();
}

export {
  addArmy,
  emptyScenario,
  listArmies,
  listScenarioStateNames,
  listScenarioTargets,
  removeArmy,
  renameScenarioStateKey,
  resolveArmyMode,
  setArmyMode,
  syncScenarioToStates,
  updateArmyField
};
