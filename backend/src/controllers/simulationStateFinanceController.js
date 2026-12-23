import { transferStateBudgetPot, updateStateBudgetShares } from '../services/stateFinance/stateBudgetActionService.js';
import { getStateFinanceRecord } from '../services/stateFinance/stateFinanceService.js';
import { repayDebtEarlyRecord } from '../services/stateFinance/earlyRepaymentService.js';
import { getStateArmyShortagesRecord } from '../services/military/armyShortageService.js';
import { WarError } from '../services/warErrors.js';
import { getStateArmyBudgets } from '../services/armyBudget/armyBudgetReadService.js';
import { transferArmyBudget, updateArmyBudgetShares } from '../services/armyBudget/armyBudgetActionService.js';
import { updateConfederationContributionsRecord } from '../services/confederation/confederationMembershipAdminService.js';

function respond(handler) {
  return async (request, response) => {
    try {
      response.json({ data: await handler(request) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const getStateFinances = respond((request) => getStateFinanceRecord(request.params.simulationId, request.params.stateId));
const putStateBudgetShares = respond((request) =>
  updateStateBudgetShares(request.params.simulationId, request.params.stateId, request.body));
const postStateBudgetTransfer = respond((request) =>
  transferStateBudgetPot(request.params.simulationId, request.params.stateId, request.body));
const postDebtEarlyRepayment = respond((request) =>
  repayDebtEarlyRecord(request.params.simulationId, request.params.stateId, request.body));

const getArmyBudgets = respond((request) => getStateArmyBudgets(request.params.simulationId, request.params.stateId));
const getArmyShortages = respond((request) => getStateArmyShortagesRecord(request.params.simulationId, request.params.stateId));
const postArmyBudgetShares = respond((request) =>
  updateArmyBudgetShares(request.params.simulationId, request.params.stateId, request.body));
const postArmyBudgetTransfer = respond((request) =>
  transferArmyBudget(request.params.simulationId, request.params.stateId, request.body));

const putConfederationContributions = respond((request) =>
  updateConfederationContributionsRecord(request.params.simulationId, request.params.stateId, request.body));

export {
  getArmyBudgets,
  getArmyShortages,
  getStateFinances,
  postArmyBudgetShares,
  postArmyBudgetTransfer,
  postDebtEarlyRepayment,
  postStateBudgetTransfer,
  putConfederationContributions,
  putStateBudgetShares
};
