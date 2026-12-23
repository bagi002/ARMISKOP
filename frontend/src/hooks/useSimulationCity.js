import { screenRecords } from '../utils/screenRecords';
import useEconomyRecord from './useEconomyRecord';

function useSimulationCity(simulationId, cityId) {
  return useEconomyRecord(screenRecords.city(simulationId, cityId));
}

export default useSimulationCity;
