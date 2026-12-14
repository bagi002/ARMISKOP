import { isScheduleOwnedName, resolveScheduledStateName, scheduleOwnedArmyNames } from '../../../../shared/game/mapScenarioNameSchedule.js';
import { all } from '../../config/database.js';
import {
  insertStateNameChange,
  isArmyNameTaken,
  isStateNameTaken,
  listStateArmies,
  listStateNameScheduleRows,
  renameArmy,
  renameState,
  saveStateNameSchedule
} from '../../repositories/stateNames/stateNameScheduleRepository.js';

// Istorijska promjena imena drzave i njene vojske (REQ-SW-709).

// Pri startu partije: raspored iz scenarija sa imenom sa starta i clanstvom u KF.
async function applyScenarioNameSchedules(simulation, scenario) {
  const schedules = scenario?.nameSchedule ?? {};
  if (!Object.keys(schedules).length) return;
  const idsByName = new Map(simulation.states.map((state) => [state.name, Number(state.id)]));
  for (const [name, schedule] of Object.entries(schedules)) {
    const stateId = idsByName.get(name);
    if (!stateId) continue;
    const [membership] = await all(
      'SELECT confederation_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;',
      [simulation.id, stateId]
    );
    await saveStateNameSchedule(simulation.id, {
      stateId,
      baseName: name,
      baseArmyNames: [...(scenario.armyNames?.[name] ?? []), `Vojska ${name}`],
      startConfederationId: membership ? Number(membership.confederation_state_id) : null,
      schedule
    });
  }
  // Partija koja pocinje posle neke promjene (npr. start 1970) odmah nosi istorijsko ime.
  await applyStateNameScheduleTurn(simulation.id);
}

function factsOf(row, year) {
  return {
    year,
    leftConfederation: row.startConfederationId !== null && row.confederationId === null,
    isConfederationMember: row.confederationId !== null,
    federationMembers: row.memberCount
  };
}

// Vojska iz scenarija/rasporeda dobija novo ime; vojska koju je igrac preimenovao ostaje.
async function renameScheduledArmy(simulationId, row, armyName) {
  if (!armyName) return null;
  const owned = scheduleOwnedArmyNames(row);
  const army = (await listStateArmies(simulationId, row.stateId)).find((entry) => owned.has(entry.name));
  if (!army || army.name === armyName || (await isArmyNameTaken(simulationId, armyName, army.id))) return null;
  await renameArmy(simulationId, army.id, armyName);
  return { oldArmyName: army.name, newArmyName: armyName };
}

async function applyStateNameScheduleTurn(simulationId, stateId = null) {
  const [calendar] = await all('SELECT current_year, turn_number FROM simulations WHERE id = ?;', [simulationId]);
  if (!calendar) return { changes: [] };
  const year = Number(calendar.current_year);
  const changes = [];
  for (const row of await listStateNameScheduleRows(simulationId, stateId)) {
    const resolved = resolveScheduledStateName({ baseName: row.baseName, schedule: row.schedule, facts: factsOf(row, year) });
    let renamed = null;
    if (resolved.name !== row.currentName && isScheduleOwnedName(row.currentName, row.baseName, row.schedule)
      && !(await isStateNameTaken(simulationId, resolved.name, row.stateId))) {
      await renameState(simulationId, row.stateId, resolved.name);
      renamed = { oldName: row.currentName, newName: resolved.name };
    }
    const army = await renameScheduledArmy(simulationId, row, resolved.armyName);
    if (!renamed && !army) continue;
    const change = {
      stateId: row.stateId, turnNumber: Number(calendar.turn_number), year,
      oldName: renamed?.oldName ?? row.currentName, newName: renamed?.newName ?? row.currentName,
      ...(army ?? {}), note: resolved.entry?.note ?? null
    };
    await insertStateNameChange(simulationId, change);
    changes.push(change);
  }
  return { changes };
}

// Planirana imena nove vojske drzave sa rasporedom (REQ-SW-750): naziv aktuelnog perioda (npr. Teritorijalna
// odbrana od 1969), pa imena iz scenarija bez generickog "Vojska <ime sa starta>". null = drzava nema raspored.
async function loadScheduledArmyNames(simulationId, stateId) {
  const row = (await listStateNameScheduleRows(simulationId)).find((entry) => entry.stateId === Number(stateId));
  if (!row) return null;
  const [calendar] = await all('SELECT current_year FROM simulations WHERE id = ?;', [simulationId]);
  const resolved = resolveScheduledStateName({
    baseName: row.baseName, schedule: row.schedule, facts: factsOf(row, Number(calendar?.current_year))
  });
  const generic = `Vojska ${row.baseName}`;
  return [...new Set([resolved.armyName, ...row.baseArmyNames].filter((name) => name && name !== generic))];
}

export { applyScenarioNameSchedules, applyStateNameScheduleTurn, loadScheduledArmyNames };
