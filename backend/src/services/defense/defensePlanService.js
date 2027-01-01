import { resolveStateArmyDenial } from '../../repositories/confederation/confederationRulesGuard.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import {
  DEFENSE_RUN_ORDER, planAirBases, planArmyBalance, planArmyBudgets, planArmyGoals, planCreateArmy, planEnableGenerals
} from '../../../../shared/military/index.js';
import { loadArmyBalanceInput } from '../../repositories/defense/defenseArmyBalanceRepository.js';
import { AIR_BASE_CONSTRUCTION_COST } from '../../../../shared/movement/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { findDefenseCycle } from '../../repositories/defense/defenseCycleRepository.js';
import { hasAppliedBudgetCycle } from '../../repositories/premier/budgetCycleRepository.js';
import { listSimulationArmyNames, loadDefenseWorld } from '../../repositories/defense/defenseWorldRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { loadPlannedArmyNames } from '../maps/plannedArmyNames.js';
import { planMemberFormationConsolidation, planMemberFormationCreate } from './memberFormationService.js';
import { loadArmyRoster, planSurplusArmies, withoutSurplusArmies } from './surplusArmyService.js';
import { planDefenseReform } from './armyReformService.js';
import { loadDefenseBudgetInput } from './defenseBudgetInput.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';

// Planovi ministra odbrane (REQ-SW-403..409): isti planeri za pregled i za obracun.
const DEFENSE_POST = 'defense';
const MEMBER_MAX_ARMIES = 1;

function eur(value) {
  return `${Math.round(Number(value) || 0).toLocaleString('sr-RS')} EUR`;
}

async function loadDefenseOptions(stateId) {
  const options = {};
  for (const key of DEFENSE_RUN_ORDER) {
    const state = await loadMandateOptionState(stateId, key, DEFENSE_POST);
    options[key] = { enabled: state.enabled, params: state.params };
  }
  return options;
}

function signatures(world) {
  return {
    enemySignature: [...world.enemies].sort((left, right) => left - right).join(','),
    armySignature: world.armies.map((army) => army.armyId).sort((left, right) => left - right).join(',')
  };
}

// Razlog raspodjele u ovom potezu ili null (REQ-SW-405).
function resolveBudgetDue(cycle, turnNumber, params, signs, input, newGovernmentBudget) {
  if (!cycle) return 'prva raspodjela';
  if (turnNumber - cycle.lastCycleTurn >= params.cycleTurns) return 'redovan ciklus';
  if (!params.rebalanceOnEvents) return null;
  if (newGovernmentBudget && cycle.lastCycleTurn < turnNumber) return 'rebalans: novi budžet vlade';
  if (cycle.enemySignature !== signs.enemySignature) return 'rebalans: promjena ratova';
  if (cycle.armySignature !== signs.armySignature) return 'rebalans: promjena vojski';
  if (input.armies.some((army) => army.balance < army.obligations)) return 'rebalans: vojska ne pokriva obaveze';
  return null;
}

async function planBudgets(world, options) {
  const params = options['defense.armyBudgets'].params;
  const airPlan = options['defense.airBases'].enabled && world.hasMap ? planAirBases(world, options['defense.airBases'].params) : null;
  const input = await loadDefenseBudgetInput(world, (airPlan?.actions.length ?? 0) * AIR_BASE_CONSTRUCTION_COST);
  if (!input) return { actions: [], skipped: ['Država nema podijeljen budžet.'], notes: [] };
  if (!input.armies.length) return { actions: [], skipped: ['Država nema vojsku.'], notes: [] };
  const plan = planArmyBudgets(input, params);
  const turnNumber = await findSimulationTurnNumber(world.simulationId);
  const signs = signatures(world);
  const cycle = await findDefenseCycle(world.stateId);
  const due = resolveBudgetDue(cycle, turnNumber, params, signs, input, await hasAppliedBudgetCycle(world.stateId, turnNumber));
  const actions = [
    ...plan.lines.map((line) => ({
      kind: 'share',
      reason: `${line.name}: ${line.percent}% priliva (~${eur(line.perTurn)}/potez; zahtjev: obavezno ${eur(line.request.mandatory)}, `
        + `popuna ${eur(line.request.fill)}, rast ${eur(line.request.growth)}; težina ${line.weight})`
    })),
    ...plan.transfers.map((transfer) => ({ kind: 'transfer', reason: `Prenos ${eur(transfer.amount)} iz neraspoređenog u ${transfer.name}` }))
  ];
  const nextTurn = cycle ? cycle.lastCycleTurn + params.cycleTurns : turnNumber;
  const notes = [
    `Očekivani vojni priliv ${eur(input.income)}/potez; neraspoređeno ${plan.unassignedPercent}% (stanje ${eur(input.unassignedBalance)}).`,
    due ? `Raspodjela u ovom potezu (${due}).` : `Bez izmjena do poteza ${nextTurn} ili rebalansa.`
  ];
  return { actions, skipped: [], notes, budgetPlan: plan, due, turnNumber, signs };
}

async function planDefenseOption(key, loadedWorld, options) {
  if (!loadedWorld) return { actions: [], skipped: ['UN nema ministra odbrane.'], notes: [] };
  const world = ['defense.generals', 'defense.armyBudgets'].includes(key)
    ? await withoutSurplusArmies(loadedWorld, options) : loadedWorld;
  const params = options[key].params;
  switch (key) {
    case 'defense.createArmy': {
      // Konfederacija moze zabraniti republici vojsku ili ograniciti broj vojski (REQ-SW-611).
      const denial = await resolveStateArmyDenial(world.simulationId, world.stateId);
      if (denial) return { actions: [], skipped: [denial], notes: [] };
      // Clanica KF nema pravu vojsku: osnovna formacija (TO / milicija) i dodatne formacije iz scenarija
      // koje dozvoljava limit vojnika KF (MUP, ZNG...) (REQ-SW-750, REQ-SW-751).
      const member = await findMemberRules(world.simulationId, world.stateId);
      const takenNames = await listSimulationArmyNames(world.simulationId);
      if (member) {
        const formations = await planMemberFormationCreate(world, member, takenNames);
        if (formations.length) return { actions: formations, skipped: [], notes: [] };
      }
      return planCreateArmy(
        world,
        member ? { ...params, maxArmies: Math.min(params.maxArmies, MEMBER_MAX_ARMIES) } : params,
        takenNames,
        await loadPlannedArmyNames(world.simulationId, world.stateName, world.stateId),
        member ? MEMBER_MAX_ARMIES : await loadArmyRoster(world)
      );
    }
    case 'defense.armyBalance': {
      // Poslije izlaska iz KF formacije postepeno prelaze u glavnu vojsku (REQ-SW-752); tada nema obicnog rasporeda.
      const consolidation = await planMemberFormationConsolidation(world);
      if (consolidation.length) return { actions: consolidation, skipped: [], notes: ['Gašenje formacija iz vremena federacije.'] };
      // Automatski napravljen visak vojski vraca se u glavnu vojsku i u ratu (REQ-SW-766).
      const surplus = await planSurplusArmies(world);
      if (surplus) return { ...surplus, skipped: [] };
      return planArmyBalance(
        await loadArmyBalanceInput(world.simulationId, world.armies, { atWar: world.enemies.size > 0 }),
        params,
        world.enemies.size > 0
      );
    }
    case 'defense.generals': {
      if (!world.armies.length) {
        const denial = await resolveStateArmyDenial(world.simulationId, world.stateId);
        return { actions: [], skipped: [denial || 'Država nema vojsku.'], notes: [] };
      }
      const generals = planEnableGenerals(world, params).map((action) => ({ ...action, kind: 'enable' }));
      const goalBias = await loadStateGoalBias(world.simulationId, world.stateId);
      const goals = world.hasMap
        // Formacije clanice KF samo brane teritoriju, bez napada i pripreme napada (REQ-SW-753).
        ? planArmyGoals(world, (await findMemberRules(world.simulationId, world.stateId)) ? { ...params, defensiveOnly: true } : params, goalBias)
        : { actions: [], notes: ['Simulacija nema mapu.'] };
      return { actions: [...generals, ...goals.actions.map((action) => ({ ...action, kind: 'goals' }))], skipped: [], notes: goals.notes };
    }
    case 'defense.airBases':
      return world.hasMap ? { skipped: [], ...planAirBases(world, params) } : { actions: [], skipped: ['Simulacija nema mapu.'], notes: [] };
    case 'defense.reform':
      return planDefenseReform(world, params);
    case 'defense.armyBudgets':
      return planBudgets(world, options);
    default:
      return { actions: [], skipped: [], notes: [] };
  }
}

// Pregled "sta bih uradio sledeceg poteza" za panel mandata (REQ-SW-409).
async function buildDefensePreview(simulationId, stateId) {
  const options = await loadDefenseOptions(stateId);
  const world = await loadDefenseWorld(simulationId, stateId);
  const preview = {};
  for (const key of DEFENSE_RUN_ORDER) {
    try {
      const plan = await planDefenseOption(key, world, options);
      preview[key] = {
        actions: plan.actions.map((action) => ({ text: action.reason })),
        skipped: (plan.skipped ?? []).map((entry) => (typeof entry === 'string' ? entry : entry.text)),
        notes: plan.notes ?? []
      };
    } catch (error) {
      preview[key] = { actions: [], skipped: [`Greška pregleda: ${error.message}`], notes: [] };
    }
  }
  return preview;
}

export { DEFENSE_POST, buildDefensePreview, eur, loadDefenseOptions, planDefenseOption };
