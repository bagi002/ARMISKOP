#!/usr/bin/env node
// Postavlja nacionalne ciljeve AI drzava u partiji u toku (REQ-SW-712) iz scripts/maps/goals/<izvor>.json.
// Imena drzava i gradova su imena u partiji; validacija je ista kao za scenario mape. Drzava igraca se preskace.
// Bez --apply samo ispisuje plan; --apply pravi kopiju baze i upisuje u jednoj transakciji (raspored se brise).
// Pokretanje: node backend/scripts/setSimulationGoals.js <simulationId> balkan-1997-2011 [--apply]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeScenarioStateGoals } from '../../shared/game/mapScenarioStateGoals.js';
import { all } from '../src/config/databaseConnection.js';
import { replaceStateGoals, saveStateGoalSchedule } from '../src/repositories/government/nationalGoalRepository.js';
import { withTransaction } from '../src/repositories/simulationWarWriteHelpers.js';
import { backupDatabase } from './liveCities/backupDatabase.js';
import { resolveGoalList } from '../src/services/government/nationalGoalApplyService.js';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

async function loadContext(simulationId) {
  const states = await all(
    'SELECT id, name, player_id FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL;',
    [simulationId]
  );
  const cities = await all('SELECT id, name FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  const members = await all(
    'SELECT member_state_id, confederation_state_id FROM simulation_confederation_members WHERE simulation_id = ?;',
    [simulationId]
  );
  return {
    states,
    idsByName: new Map(states.map((row) => [row.name, Number(row.id)])),
    cityIdsByName: new Map(cities.map((row) => [row.name, Number(row.id)])),
    memberHost: new Map(members.map((row) => [Number(row.member_state_id), Number(row.confederation_state_id)]))
  };
}

async function main() {
  const [simulationArg, sourceName, flag] = process.argv.slice(2);
  const simulationId = Number(simulationArg);
  if (!Number.isInteger(simulationId) || !sourceName) throw new Error('Upotreba: setSimulationGoals.js <simulationId> <izvor> [--apply]');
  const source = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, 'maps', 'goals', `${sourceName}.json`), 'utf8'));
  const context = await loadContext(simulationId);
  const normalized = normalizeScenarioStateGoals(
    source.stateGoals, new Set(context.states.map((row) => row.name)), new Set(context.cityIdsByName.keys())
  );
  if (normalized.error) throw new Error(normalized.error);
  const players = new Set(context.states.filter((row) => row.player_id !== null).map((row) => row.name));
  const plan = Object.entries(normalized.stateGoals).filter(([name]) => !players.has(name)).map(([name, goals]) => ({
    name, stateId: context.idsByName.get(name),
    goals: resolveGoalList(goals, context.idsByName, context.cityIdsByName, context.memberHost)
  }));
  plan.forEach((entry) => console.log(`${entry.name}: ${entry.goals.map((goal) => `${goal.priority}. ${goal.kind}`).join(', ')}`));
  [...players].filter((name) => source.stateGoals[name]).forEach((name) => console.log(`${name}: preskoceno (igrac)`));
  if (flag !== '--apply') {
    console.log('\nSamo plan; za upis dodaj --apply.');
    return;
  }
  console.log(`Kopija baze: ${await backupDatabase(`goals-${simulationId}`)}`);
  await withTransaction(async () => {
    for (const entry of plan) {
      await replaceStateGoals(simulationId, entry.stateId, entry.goals);
      await saveStateGoalSchedule(simulationId, entry.stateId, []);
    }
  });
  console.log(`Upisani ciljevi za ${plan.length} drzava.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
