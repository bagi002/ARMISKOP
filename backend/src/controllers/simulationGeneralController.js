import { getGeneralRecord } from '../services/general/generalReadService.js';
import { addGeneralGoal, deleteGeneralGoal, moveGeneralGoal, updateGeneralGoal } from '../services/general/generalGoalService.js';
import { WarError } from '../services/warErrors.js';

// General vojske (REQ-SW-400).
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

const getGeneral = respond((request) => getGeneralRecord(request.params.simulationId, request.params.armyId));
const postGeneralGoal = respond((request) => addGeneralGoal(request.params.simulationId, request.params.armyId, request.body));
const postGeneralGoalUpdate = respond((request) =>
  updateGeneralGoal(request.params.simulationId, request.params.armyId, request.params.goalId, request.body));
const postGeneralGoalMove = respond((request) =>
  moveGeneralGoal(request.params.simulationId, request.params.armyId, request.params.goalId, request.body));
const deleteGeneralGoalRoute = respond((request) =>
  deleteGeneralGoal(request.params.simulationId, request.params.armyId, request.params.goalId));

export { deleteGeneralGoalRoute, getGeneral, postGeneralGoal, postGeneralGoalMove, postGeneralGoalUpdate };
