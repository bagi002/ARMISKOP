import { GENERAL_RUN_ORDER } from '../../../../shared/military/index.js';
import { AIR_BASE_CONSTRUCTION_COST } from '../../../../shared/movement/index.js';
import { createSimulationArmy } from '../../repositories/simulationArmyRepository.js';
import { buildAirBase } from '../../repositories/airBases/airBaseRepository.js';
import { addToArmyPot, saveArmyShares } from '../../repositories/armyBudget/armyBudgetPotRepository.js';
import { deleteArmyMandates } from '../../repositories/defense/defenseArmyBalanceRepository.js';
import { saveDefenseCycle } from '../../repositories/defense/defenseCycleRepository.js';
import { listArmyGoals, replaceArmyGoals } from '../../repositories/general/generalGoalRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { attempt } from '../general/generalReport.js';
import { transferSimulationArmyGroupToArmyRecord } from '../simulationArmyCrossTransferService.js';
import { deleteSimulationArmyRecord } from '../simulationArmyService.js';
import { resolveGoalParams } from '../general/generalGoalService.js';
import { writeMandateOption } from '../government/mandateWriteService.js';

// Izvrsenje planova ministra odbrane (REQ-SW-405..408); radnja koja ne uspije ide u preskoceno.
const MINISTER_ACTOR = Object.freeze({ actor: 'defense', playerId: null });

async function executeCreateArmy({ simulationId, stateId, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => createSimulationArmy(simulationId, { stateId, name: action.name }));
  }
}

// Prebacivanje jedinica i brisanje prazne vojske (REQ-SW-451); novac brisane vojske prelazi u vojsku cuvara.
async function executeArmyBalance({ simulationId, plan, report }) {
  for (const action of plan.actions) {
    if (action.kind === 'move') {
      await attempt(report, action.reason, () => transferSimulationArmyGroupToArmyRecord(simulationId, action.fromArmyId, action.groupId, { targetArmyId: action.toArmyId }));
      continue;
    }
    await attempt(report, action.reason, async () => {
      if (action.balance > 0) {
        await withTransaction(async () => {
          await addToArmyPot(action.keeperArmyId, action.balance);
          await addToArmyPot(action.armyId, -action.balance);
        });
      }
      await deleteSimulationArmyRecord(simulationId, action.armyId);
      await deleteArmyMandates(action.armyId);
    });
  }
}

async function enableGeneral(simulationId, stateId, post) {
  const turnNumber = await findSimulationTurnNumber(simulationId);
  await withTransaction(async () => {
    for (const optionKey of GENERAL_RUN_ORDER) {
      await writeMandateOption({ simulationId, stateId, post, optionKey, enabled: true, params: undefined, actor: MINISTER_ACTOR, turnNumber });
    }
  });
}

async function replaceGoals(simulationId, stateId, armyId, goals) {
  const current = await listArmyGoals(armyId);
  const resolved = [];
  for (const goal of goals) {
    const previous = current.find((entry) => entry.kind === goal.kind && Number(entry.params.targetStateId) === Number(goal.params.targetStateId)) ?? null;
    resolved.push({ kind: goal.kind, params: await resolveGoalParams(simulationId, goal.kind, goal.params, previous) });
  }
  const turnNumber = await findSimulationTurnNumber(simulationId);
  await withTransaction(() => replaceArmyGoals({ simulationId, stateId, armyId, goals: resolved, turnNumber, setBy: 'minister' }));
}

async function executeGenerals({ simulationId, stateId, world, plan, report }) {
  const postById = new Map(world.armies.map((army) => [army.armyId, army.post]));
  for (const action of plan.actions) {
    if (action.kind === 'enable') await attempt(report, action.reason, () => enableGeneral(simulationId, stateId, postById.get(action.armyId)));
    else await attempt(report, `Ciljevi ${action.reason}`, () => replaceGoals(simulationId, stateId, action.armyId, action.goals));
  }
}

async function executeAirBases({ simulationId, stateId, plan, report }) {
  for (const action of plan.actions) {
    const base = await attempt(report, action.reason, () => buildAirBase(simulationId, stateId, action.cell));
    if (base) report.spent += AIR_BASE_CONSTRUCTION_COST;
  }
}

async function executeArmyBudgets({ simulationId, stateId, plan, report }) {
  const budget = plan.budgetPlan;
  if (!budget || !plan.due) return;
  await withTransaction(async () => {
    await saveArmyShares(stateId, budget.shares);
    for (const transfer of budget.transfers) await addToArmyPot(transfer.armyId, transfer.amount);
    await saveDefenseCycle({ simulationId, stateId, turnNumber: plan.turnNumber, ...plan.signs });
  });
  plan.actions.forEach((action) => report.actions.push({ text: action.reason }));
  report.spent += budget.transfers.reduce((sum, transfer) => sum + transfer.amount, 0);
}

const DEFENSE_EXECUTORS = Object.freeze({
  'defense.createArmy': executeCreateArmy,
  'defense.armyBalance': executeArmyBalance,
  'defense.generals': executeGenerals,
  'defense.airBases': executeAirBases,
  'defense.armyBudgets': executeArmyBudgets
});

export { DEFENSE_EXECUTORS };
