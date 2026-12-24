import { getIndustryStatisticsRecord } from '../services/industryStatisticsService.js';
import { getSimulationStatisticsRecord } from '../services/simulationStatisticsService.js';
import { getStateIndicatorsRecord } from '../services/stateIndicators/stateIndicatorService.js';
import { WarError } from '../services/warErrors.js';

function respondWith(loadRecord) {
  return async (request, response) => {
    try {
      response.json({ data: await loadRecord(request.params.simulationId, { playerId: request.multiplayer?.playerId ?? null }) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const getSimulationStatistics = respondWith(getSimulationStatisticsRecord);
const getIndustryStatistics = respondWith(getIndustryStatisticsRecord);

const getStateIndicators = (request, response) => respondWith((simulationId) => getStateIndicatorsRecord(simulationId, request.params.stateId))(request, response);

export { getIndustryStatistics, getSimulationStatistics, getStateIndicators };
