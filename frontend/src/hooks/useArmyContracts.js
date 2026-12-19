import { fetchContracts } from '../api/simulationProcurementApi';
import useOwnedRecord from './useOwnedRecord';

const NO_CONTRACTS = Object.freeze([]);

// Ugovori jedne vojske (REQ-SW-180, REQ-SW-1203); reloadKey osvezava listu kada se vojska ponovo ucita (npr. posle potpisa).
function useArmyContracts(simulationId, armyId, reloadKey) {
  const { data, isLoading, error, reload } = useOwnedRecord(
    () => fetchContracts(simulationId, { armyId }), `${simulationId}:${armyId}`, reloadKey
  );
  return { contracts: data ?? NO_CONTRACTS, isLoading, error, reload };
}

export default useArmyContracts;
