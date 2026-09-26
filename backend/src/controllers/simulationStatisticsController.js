import { getSimulationStatisticsRecord } from '../services/simulationStatisticsService.js';
import { WarError } from '../services/warErrors.js';

async function getSimulationStatistics(request, response) {
  try {
    response.json({ data: await getSimulationStatisticsRecord(request.params.simulationId) });
  } catch (error) {
    if (error instanceof WarError) {
      response.status(error.statusCode).json({ message: error.message, code: error.code });
      return;
    }
    response.status(400).json({ message: error.message });
  }
}

export { getSimulationStatistics };
