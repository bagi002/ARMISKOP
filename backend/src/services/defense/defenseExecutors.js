import { GENERAL_RUN_ORDER } from '../../../../shared/military/index.js';
import { generalPost } from '../../../../shared/government/index.js';
import { AIR_BASE_CONSTRUCTION_COST } from '../../../../shared/movement/index.js';
import { all } from '../../config/database.js';
import { createSimulationArmy } from '../../repositories/simulationArmyRepository.js';
import { buildAirBase } from '../../repositories/airBases/airBaseRepository.js';
import { addToArmyPot, saveArmyShares } from '../../repositories/armyBudget/armyBudgetPotRepository.js';
import { countOpenProcurement, deleteArmyMandates } from '../../repositories/defense/defenseArmyBalanceRepository.js';
import { retireArmyToMain } from '../../repositories/defense/surplusArmyRepository.js';
import { saveDefenseCycle } from '../../repositories/defense/defenseCycleRepository.js';
import { listArmyGoals, replaceArmyGoals } from '../../repositories/general/generalGoalRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { attempt } from '../general/generalReport.js';
import { executeReform } from './armyReformExecutor.js';
import { transferSimulationArmyGroupToArmyRecord, transferSimulationArmyWeaponStacksToArmyRecord } from '../simulationArmyCrossTransferService.js';
import { deleteSimulationArmyRecord, renameSimulationArmyRecord } from '../simulationArmyService.js';
import { resolveGoalParams } from '../general/generalGoalService.js';
import { writeMandateOption } from '../government/mandateWriteService.js';

// Izvrsenje planova ministra odbrane (REQ-SW-405..408, REQ-SW-637); radnja koja ne uspije ide u preskoceno.
const MINISTER_ACTOR = Object.freeze({ actor: 'defense', playerId: null });

async function shouldEnableGeneralsOnNewArmy(stateId) {
  const generals = await loadMandateOptionState(stateId, 'defense.generals', 'defense');
  return Boolean(generals.enabled && generals.params.enableGenerals);
}

async function enableGeneral(simulationId, stateId, post) {
  const turnNumber = await findSimulationTurnNumber(simulationId);
  await withTransaction(async () => {
    for (const optionKey of GENERAL_RUN_ORDER) {
      await writeMandateOption({ simulationId, stateId, post, optionKey, enabled: true, params: undefined, actor: MINISTER_ACTOR, turnNumber });
    }
  });
}

// Nova vojska odmah dobija generala u istom potezu (svijet za defense.generals jos nema tu vojsku).
async function executeCreateArmy({ simulationId, stateId, plan, report }) {
  const enableOnCreate = await shouldEnableGeneralsOnNewArmy(stateId);
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      await createSimulationArmy(simulationId, { stateId, name: action.name });
      if (!enableOnCreate) return;
      const [army] = await all(
        'SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND name = ?;',
        [simulationId, stateId, action.name]
      );
      if (!army) return;
      await enableGeneral(simulationId, stateId, generalPost(army.id));
      report.actions.push({ text: `${action.name}: uključen general (svih 8 opcija)` });
    });
  }
}

// Prebacivanje jedinica i brisanje prazne vojske (REQ-SW-451); novac brisane vojske prelazi u vojsku cuvara.
// REQ-SW-752: merge_unit / merge_reserve / rename pri gasenju formacija clanice poslije izlaska iz KF.
// REQ-SW-766: retire predaje novac i nabavku viska vojske glavnoj vojsci.
async function executeArmyBalance({ simulationId, stateId, plan, report }) {
  for (const action of plan.actions) {
    if (action.kind === 'retire') {
      await attempt(report, action.reason, () => retireArmyToMain({ stateId, ...action }));
      continue;
    }
    if (action.kind === 'move' || action.kind === 'merge_unit') {
      const target = { targetArmyId: action.toArmyId, targetParentGroupId: action.targetParentGroupId ?? null };
      await attempt(report, action.reason, () => transferSimulationArmyGroupToArmyRecord(simulationId, action.fromArmyId, action.groupId, target));
      continue;
    }
    if (action.kind === 'merge_reserve') {
      const payload = { targetArmyId: action.toArmyId, targetGroupId: action.targetGroupId, transfers: action.transfers };
      await attempt(report, action.reason, () => transferSimulationArmyWeaponStacksToArmyRecord(simulationId, action.fromArmyId, payload));
      continue;
    }
    if (action.kind === 'rename') {
      await attempt(report, action.reason, () => renameSimulationArmyRecord(simulationId, action.armyId, { name: action.name }));
      continue;
    }
    await attempt(report, action.reason, async () => {
      if (await countOpenProcurement(action.armyId)) throw new Error('Vojska još ima otvorenu nabavku.');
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
  'defense.reform': executeReform,
  'defense.armyBudgets': executeArmyBudgets
});

export { DEFENSE_EXECUTORS };
