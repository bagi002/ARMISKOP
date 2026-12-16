import { all, database, run } from '../src/config/databaseConnection.js';
import { listStateGoals, listStateGoalScheduleRows, saveStateGoalSchedule } from '../src/repositories/government/nationalGoalRepository.js';
import { resolveGoalList } from '../src/services/government/nationalGoalApplyService.js';
import { getMapTemplate } from '../src/services/maps/mapCatalogService.js';
import { MAX_GOALS_PER_STATE } from '../../shared/government/nationalGoalPolicy.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const SIMULATION_ID = 253;
const CROATIA_ID = 1157;
const BOSNIA_ID = 1158;

function isHercegBosna(goal) {
  return goal.kind === 'form_state' && goal.params?.formedStateName === 'Herceg Bosna';
}

function missingGoal(goals, goal) {
  if (goals.some(isHercegBosna)) return null;
  const taken = new Set(goals.map(({ priority }) => priority));
  const slots = [goal.priority, ...Array.from({ length: MAX_GOALS_PER_STATE }, (_, index) => index + 1)];
  const priority = slots.find((slot) => !taken.has(slot));
  if (priority === undefined || goals.length >= MAX_GOALS_PER_STATE) {
    throw new Error('Nema slobodnog mjesta za novi cilj Hrvatske.');
  }
  return { ...goal, priority };
}

async function planRepair() {
  const [simulation] = await all('SELECT name, map_name, current_year FROM simulations WHERE id = ?;', [SIMULATION_ID]);
  if (simulation?.name !== 'BALKANIKA' || simulation.map_name !== 'Balkan 1960' || simulation.current_year < 1990) {
    throw new Error('Stanje simulacije ne odgovara BALKANICI od 1990.');
  }
  const [[croatia], [bosnia]] = await Promise.all([CROATIA_ID, BOSNIA_ID].map((id) => all(
    `SELECT n.base_name, s.player_id FROM simulation_states s
     JOIN simulation_state_name_schedules n ON n.state_id = s.id
     WHERE s.simulation_id = ? AND s.id = ? AND s.absorbed_into_state_id IS NULL;`,
    [SIMULATION_ID, id]
  )));
  if (croatia?.base_name !== 'NR Hrvatska' || croatia.player_id !== null || bosnia?.base_name !== 'NR Bosna i Hercegovina') {
    throw new Error('Očekivane su AI Hrvatska i aktivna BiH u BALKANICI.');
  }
  const scenario = getMapTemplate('balkan-1950').template.scenario;
  const source = scenario.stateGoals[croatia.base_name].goalSchedule.find(({ fromYear }) => fromYear === 1990)
    .goals.find(isHercegBosna);
  const cities = await all('SELECT id, name FROM simulation_cities WHERE simulation_id = ?;', [SIMULATION_ID]);
  const ids = new Map(cities.map(({ name, id }) => [name, id]));
  const [goal] = resolveGoalList([source], new Map([[bosnia.base_name, BOSNIA_ID]]), ids, new Map());
  if (goal.params.cityIds.length !== source.params.cityNames.length) throw new Error('Nedostaje grad iz scenarija.');

  const row = (await listStateGoalScheduleRows(SIMULATION_ID)).find(({ stateId }) => stateId === CROATIA_ID);
  if (!row?.schedule.some(({ fromYear }) => fromYear === 1990)) {
    throw new Error('Očekivan je hrvatski raspored sa rasponom od 1990.');
  }
  const activeGoal = missingGoal(await listStateGoals(CROATIA_ID), goal);
  const schedule = row.schedule.map((band) => {
    const extra = band.fromYear >= 1990 ? missingGoal(band.goals, goal) : null;
    return extra ? { ...band, goals: [...band.goals, extra].sort((a, b) => a.priority - b.priority) } : band;
  });
  return { activeGoal, schedule, changed: schedule.some((band, index) => band !== row.schedule[index]) };
}

async function main() {
  await run('PRAGMA busy_timeout = 5000;');
  const initial = await planRepair();
  if (!initial.activeGoal && !initial.changed) return console.log('Cilj je već upisan u partiju i raspored.');
  console.log('Dodaje se cilj Herceg Bosna Hrvatskoj u BALKANICI.');
  if (!process.argv.includes('--apply')) return;

  console.log(`Kopija baze ${await backupDatabase('herceg-bosna-192-253')}`);
  await run('BEGIN IMMEDIATE;');
  try {
    const { activeGoal, schedule, changed } = await planRepair();
    if (changed) await saveStateGoalSchedule(SIMULATION_ID, CROATIA_ID, schedule);
    if (activeGoal) {
      await run(
        'INSERT INTO simulation_state_goals (simulation_id, state_id, kind, priority, params_json) VALUES (?, ?, ?, ?, ?);',
        [SIMULATION_ID, CROATIA_ID, activeGoal.kind, activeGoal.priority, JSON.stringify(activeGoal.params)]
      );
    }
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  database.close();
}
