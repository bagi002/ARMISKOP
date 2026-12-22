import { runArmyGroupBatchRecord } from '../services/simulationArmyGroupBatchService.js';
import { resolveStatusCode } from './simulationArmyControllerShared.js';

async function runArmyGroupBatch(request, response) {
  try {
    const army = await runArmyGroupBatchRecord(request.params.simulationId, request.params.armyId, request.body);
    response.status(200).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message, code: error.code });
  }
}

export { runArmyGroupBatch };
