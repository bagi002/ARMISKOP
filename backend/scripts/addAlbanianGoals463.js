#!/usr/bin/env node
// Upisuje ciljeve Albanije za Kosovo i Iliridu (REQ-SW-950) iz preseta balkan-1950 u partiju u toku.
// Bez --apply samo ispisuje plan; --apply pravi kopiju baze. Ponovno pokretanje ne mijenja nista.
// Pokretanje: node backend/scripts/addAlbanianGoals463.js <simulationId> [--apply]
import { all, database, run } from '../src/config/databaseConnection.js';
import {
  listStateGoals, listStateGoalScheduleRows, replaceStateGoals, saveStateGoalSchedule
} from '../src/repositories/government/nationalGoalRepository.js';
import { withTransaction } from '../src/repositories/simulationWarWriteHelpers.js';
import { resolveGoalList } from '../src/services/government/nationalGoalApplyService.js';
import { getMapTemplate } from '../src/services/maps/mapCatalogService.js';
import { findActiveGoalScheduleEntry, goalsSignature } from '../../shared/government/stateGoalSchedulePolicy.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const ALBANIA = 'NR Albanija';
const FROM_YEAR = 1997;

async function planUpdate(simulationId) {
  const [simulation] = await all('SELECT name, map_name, current_year FROM simulations WHERE id = ?;', [simulationId]);
  if (simulation?.map_name !== 'Balkan 1950') throw new Error('Partija nije na mapi Balkan 1950.');
  const states = await all(
    `SELECT s.id, s.player_id, COALESCE(n.base_name, s.name) AS base_name FROM simulation_states s
     LEFT JOIN simulation_state_name_schedules n ON n.state_id = s.id
     WHERE s.simulation_id = ? AND s.absorbed_into_state_id IS NULL;`, [simulationId]
  );
  const albania = states.find((state) => state.base_name === ALBANIA);
  if (!albania || albania.player_id !== null) throw new Error('Albanija ne postoji ili je vodi igrac.');
  const stateId = Number(albania.id);
  const cities = await all('SELECT id, name FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  const idsByName = new Map(states.map((state) => [state.base_name, Number(state.id)]));
  const cityIds = new Map(cities.map((city) => [city.name, Number(city.id)]));
  const source = getMapTemplate('balkan-1950').template.scenario.stateGoals[ALBANIA].goalSchedule.filter((band) => band.fromYear >= FROM_YEAR);
  const bands = source.map((band) => ({ ...band, toYear: band.toYear ?? null, goals: resolveGoalList(band.goals, idsByName, cityIds, new Map()) }));
  for (const [index, band] of bands.entries()) {
    band.goals.filter((goal) => goal.kind === 'form_state').forEach((goal) => {
      const wanted = source[index].goals.find((entry) => entry.priority === goal.priority).params.cityNames.length;
      if (!goal.params.hostStateId || goal.params.cityIds.length !== wanted) throw new Error(`Nedostaje domacin ili grad za ${goal.params.formedStateName}.`);
    });
  }
  const row = (await listStateGoalScheduleRows(simulationId)).find((entry) => entry.stateId === stateId);
  if (!row) throw new Error('Albanija nema raspored ciljeva.');
  const schedule = [...row.schedule.filter((band) => band.fromYear < FROM_YEAR), ...bands];
  const year = Number(simulation.current_year);
  const goals = year >= FROM_YEAR ? findActiveGoalScheduleEntry(schedule, year).goals : null;
  const isCurrent = !goals || goalsSignature(await listStateGoals(stateId)) === goalsSignature(goals);
  return { stateId, schedule, goals, changed: !isCurrent || JSON.stringify(schedule) !== JSON.stringify(row.schedule) };
}

async function main() {
  const simulationId = Number(process.argv[2]);
  if (!Number.isInteger(simulationId)) throw new Error('Upotreba: addAlbanianGoals463.js <simulationId> [--apply]');
  await run('PRAGMA busy_timeout = 5000;');
  const plan = await planUpdate(simulationId);
  if (!plan.changed) return console.log('Ciljevi su vec upisani.');
  (plan.goals ?? []).forEach((goal) => console.log(`${goal.priority}. ${goal.kind} ${goal.params.formedStateName ?? ''}`));
  if (!process.argv.includes('--apply')) return console.log('Samo plan; za upis dodaj --apply.');
  console.log(`Kopija baze: ${await backupDatabase(`albanija-463-${simulationId}`)}`);
  await withTransaction(async () => {
    const { stateId, schedule, goals } = await planUpdate(simulationId);
    await saveStateGoalSchedule(simulationId, stateId, schedule);
    if (goals) await replaceStateGoals(simulationId, stateId, goals);
  });
  return console.log('Upisano.');
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  database.close();
}
