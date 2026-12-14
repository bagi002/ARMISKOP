import { all, run } from '../src/config/databaseConnection.js';
import { loadDefenseWorld } from '../src/repositories/defense/defenseWorldRepository.js';
import { DEFENSE_EXECUTORS } from '../src/services/defense/defenseExecutors.js';
import { planSurplusArmies } from '../src/services/defense/surplusArmyService.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const simulationId = 253;
const stateId = 1155;
const armyId = 285;
const keeperId = 274;

async function main() {
  await run('PRAGMA foreign_keys = ON;');
  await run('PRAGMA busy_timeout = 5000;');
  const [army] = await all('SELECT * FROM simulation_armies WHERE id = ?;', [armyId]);
  if (!army) return console.log('Višak vojske je već uklonjen.');
  if (army.simulation_id !== simulationId || army.state_id !== stateId || army.name !== 'Vojska SFR Jugoslavija') {
    throw new Error('Vojska 285 ne odgovara prijavi.');
  }
  const world = await loadDefenseWorld(simulationId, stateId);
  const plan = await planSurplusArmies(world);
  const actions = (plan?.actions ?? []).filter((action) => (action.armyId ?? action.fromArmyId) === armyId);
  const deletion = actions.find((action) => action.kind === 'delete' && action.keeperArmyId === keeperId);
  if (!deletion) throw new Error('Plan spajanja još ne može bezbjedno ugasiti ovu vojsku.');
  for (const action of actions) console.log(action.reason);
  if (!process.argv.includes('--apply')) return;
  console.log(`Kopija baze: ${await backupDatabase('visak-vojske-128-253')}`);
  const report = { actions: [], skipped: [] };
  await DEFENSE_EXECUTORS['defense.armyBalance']({ simulationId, stateId, plan: { actions }, report });
  const [remaining] = await all('SELECT id FROM simulation_armies WHERE id = ?;', [armyId]);
  if (remaining || report.skipped.length) throw new Error(JSON.stringify(report.skipped));
  console.log('Višak je uklonjen.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
