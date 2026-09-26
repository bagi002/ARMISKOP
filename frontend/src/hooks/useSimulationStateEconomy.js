import { fetchSimulationStateEconomy } from '../api/simulationEconomyApi';
import useEconomyRecord from './useEconomyRecord';

function useSimulationStateEconomy(simulationId, stateId) {
  return useEconomyRecord(() => fetchSimulationStateEconomy(simulationId, stateId), `${simulationId}/${stateId}`);
}

export default useSimulationStateEconomy;
