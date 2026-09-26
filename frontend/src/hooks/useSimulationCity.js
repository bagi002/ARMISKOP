import { fetchSimulationCity } from '../api/simulationEconomyApi';
import useEconomyRecord from './useEconomyRecord';

function useSimulationCity(simulationId, cityId) {
  return useEconomyRecord(() => fetchSimulationCity(simulationId, cityId), `${simulationId}/${cityId}`);
}

export default useSimulationCity;
