import { screenRecords } from '../utils/screenRecords';
import useEconomyRecord from './useEconomyRecord';

function useSimulationStateEconomy(simulationId, stateId) {
  return useEconomyRecord(screenRecords.stateEconomy(simulationId, stateId));
}

export default useSimulationStateEconomy;
