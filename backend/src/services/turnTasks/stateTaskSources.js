import { BUDGET_KEYS, resolveBudgetLabel, resolveExpenseBudget, splitIncomeByShares } from '../../../../shared/economy/index.js';
import { GOVERNMENT_POSTS, PREMIER_POST, resolvePostLabel } from '../../../../shared/government/index.js';
import { describeCategoryCount } from '../../../../shared/military/armyShortagePolicy.js';
import {
  FREE_ENGINEERS_MIN, HIGH_UNEMPLOYMENT_PERCENT, TASK_URGENCY, countLabel, formatMoney, isIdlePot
} from '../../../../shared/turnTasks/turnTaskPolicy.js';
import { all } from '../../config/database.js';
import { findSimulationEconomyHeader } from '../../repositories/simulationEconomyReadRepository.js';
import { listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { listStateExpenseRows } from '../../repositories/simulationStateExpenseRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadCabinetCandidatePool } from '../government/cabinetCandidateService.js';
import { loadArmyShortages } from '../military/armyShortageService.js';
import { listPresentedCities, summarizeState } from '../simulationEconomyService.js';
import { loadStateBudgetForecast, resolveStatePlan } from '../stateFinance/stateBudgetPlanService.js';

// Stavke iz stanja drzava igraca (REQ-SW-1401): vlada, oprema, kase i zaposlenost, istim racunom kao njihovi ekrani.
const MINISTRY_COUNT = GOVERNMENT_POSTS.length - 1;
const COST_TURNS = 3;
const MINISTERS = ['ministar', 'ministra', 'ministara'];

const forStates = (states, build) => Promise.all(states.map(build)).then((rows) => rows.flat().filter(Boolean));

function describeVacancies(empty) {
  const ministries = empty.filter((post) => post !== PREMIER_POST);
  const noPremier = ministries.length < empty.length;
  if (!ministries.length) return 'Vlada nema premijera';
  if (ministries.length === MINISTRY_COUNT) return noPremier ? 'Vlada nema premijera ni ministara' : `Vlada nema nijednog od ${MINISTRY_COUNT} ministara`;
  if (noPremier) return `Vlada nema premijera i ${countLabel(ministries.length, MINISTERS)}`;
  return ministries.length === 1 ? `Vlada nema ministra: ${resolvePostLabel(ministries[0])}` : `Vladi fali ${countLabel(ministries.length, MINISTERS)}`;
}

// Bez slobodnog kandidata prazno mjesto nema rjesenje, pa se ne trazi od igraca.
async function governmentTasks({ simulationId, states }) {
  return forStates(states, async (state) => {
    const filled = new Set((await listStateGovernmentPosts(state.id)).map((entry) => entry.post));
    const empty = GOVERNMENT_POSTS.filter((post) => !filled.has(post));
    if (!empty.length) return null;
    const pool = await loadCabinetCandidatePool(simulationId, state.id);
    const free = [...pool.candidates, ...pool.fallbackCandidates].filter((engineer) => !pool.governmentIds.has(engineer.id)).length;
    return free ? {
      key: `government:${state.id}`, source: 'government', urgency: TASK_URGENCY.WAITING, title: describeVacancies(empty),
      detail: `Slobodnih kandidata: ${free}`, deadlineTurn: null, stateId: state.id, target: { type: 'government', id: state.id }
    } : null;
  });
}

async function shortageTasks({ simulationId, stateIds }) {
  return (await loadArmyShortages(simulationId, stateIds)).map((army) => {
    const short = army.rows.filter((row) => row.toBuy > 0).sort((left, right) => right.toBuy - left.toBuy);
    if (!short.length) return null;
    const [first, second, ...rest] = short.map((row) => describeCategoryCount(row.value, row.toBuy, row.label));
    return {
      key: `shortage:${army.armyId}`, source: 'shortage', urgency: TASK_URGENCY.WAITING, title: `${army.name}: fali ${[first, second].filter(Boolean).join(rest.length ? ', ' : ' i ')}`,
      detail: rest.length ? `Još: ${rest.join(', ')}` : 'Manjak poslije Rezerve i naručenog', deadlineTurn: null, stateId: army.stateId,
      target: { type: 'shortage', id: army.armyId, category: short[0].value }
    };
  }).filter(Boolean);
}

// Trosak poteza po kasi: obaveze sljedeceg obracuna ili prosjek posljednjih zatvorenih poteza, sta je vece.
async function loadPotCosts(stateId, turnNumber, mandatory) {
  const spent = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  const turns = Math.min(COST_TURNS, turnNumber);
  for (const row of turns ? await listStateExpenseRows(stateId, turnNumber - turns, turnNumber - 1) : []) spent[resolveExpenseBudget(row.category)] += row.amount / turns;
  return Object.fromEntries(BUDGET_KEYS.map((key) => [key, Math.max(mandatory[key], spent[key])]));
}

async function loadPots(simulation, state, turnIncomes) {
  const forecast = await loadStateBudgetForecast(simulation, state.id, turnIncomes);
  const resolved = await resolveStatePlan(state.id, forecast);
  if (!resolved) return [];
  const { balances, plan } = resolved;
  const inflow = splitIncomeByShares(forecast.expectedIncome, plan.shares);
  const costs = await loadPotCosts(state.id, simulation.turnNumber, plan.mandatory);
  return BUDGET_KEYS.map((key) => ({
    key, label: resolveBudgetLabel(key), balance: balances[key], after: balances[key] + inflow[key] - plan.mandatory[key],
    turnCost: costs[key], expectedIncome: forecast.expectedIncome
  }));
}

function describeIdleMoney(state, idle) {
  if (!idle.length) return null;
  const total = idle.reduce((sum, pot) => sum + pot.balance, 0);
  return {
    key: `idle_money:${state.id}`, source: 'idle_money', urgency: TASK_URGENCY.BETTER, severity: total, deadlineTurn: null, stateId: state.id,
    title: idle.length === 1 ? `U kasi ${idle[0].label} stoji ${formatMoney(total)}` : `U ${countLabel(idle.length, ['kasi', 'kase', 'kasa'])} stoji ${formatMoney(total)}`,
    detail: idle.length === 1 ? 'Više od pet poteza njenih troškova' : idle.map((pot) => pot.label).join(', '),
    target: { type: 'budgets', id: state.id, pot: idle.reduce((best, pot) => (pot.balance > best.balance ? pot : best)).key }
  };
}

async function potTasks({ simulationId, states }) {
  const simulation = await findSimulationEconomyHeader(simulationId);
  const turnIncomes = await loadStateTurnIncomes(simulationId);
  return forStates(states, async (state) => {
    const pots = await loadPots(simulation, state, turnIncomes);
    return [
      ...pots.filter((pot) => pot.after < -0.5).map((pot) => ({
        key: `pot_deficit:${state.id}:${pot.key}`, source: 'pot_deficit', urgency: TASK_URGENCY.WAITING, title: `Kasi ${pot.label} nedostaje ${formatMoney(-pot.after)}`,
        detail: 'Poslije obračuna ide u minus', deadlineTurn: null, stateId: state.id, target: { type: 'budgets', id: state.id, pot: pot.key }
      })),
      describeIdleMoney(state, pots.filter(isIdlePot))
    ];
  });
}

async function unemploymentTasks({ simulationId, states }) {
  const cities = states.length ? await listPresentedCities(simulationId) : [];
  return states.map((state) => {
    const { unemployed, unemploymentPercent } = summarizeState({}, cities.filter((city) => city.stateId === state.id));
    if (!(unemploymentPercent >= HIGH_UNEMPLOYMENT_PERCENT)) return null;
    return {
      key: `unemployment:${state.id}`, source: 'unemployment', urgency: TASK_URGENCY.BETTER, severity: unemploymentPercent, deadlineTurn: null, stateId: state.id,
      title: `Bez posla je ${Math.round(unemploymentPercent)}% radne snage`, detail: `Nedostaje radnih mjesta: ${Math.round(unemployed).toLocaleString('sr-RS')}`,
      target: { type: 'factories', id: state.id }
    };
  }).filter(Boolean);
}

async function engineerTasks({ simulationId, states }) {
  return forStates(states, async (state) => {
    const [row] = await all(
      `SELECT COUNT(*) AS total FROM simulation_engineers e
        WHERE e.simulation_id = ? AND e.work_state_id = ? AND e.factory_id IS NULL AND e.workplace_type IS NULL
          AND NOT EXISTS (SELECT 1 FROM simulation_government_posts g WHERE g.engineer_id = e.id)
          AND NOT EXISTS (SELECT 1 FROM simulation_embassy_diplomats m WHERE m.engineer_id = e.id);`,
      [simulationId, state.id]
    );
    const total = Number(row.total);
    return total >= FREE_ENGINEERS_MIN ? {
      key: `engineers:${state.id}`, source: 'engineers', urgency: TASK_URGENCY.BETTER, severity: total, deadlineTurn: null, stateId: state.id,
      title: `${countLabel(total, ['inženjer', 'inženjera', 'inženjera'])} bez posla`, detail: 'Posao biraju sami: otvori im mjesta ili ih imenuj u vladu ili ambasadu', target: { type: 'engineers', id: state.id }
    } : null;
  });
}

export { engineerTasks, governmentTasks, potTasks, shortageTasks, unemploymentTasks };
