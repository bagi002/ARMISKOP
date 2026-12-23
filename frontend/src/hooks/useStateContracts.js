import { fetchContracts } from '../api/simulationProcurementApi';
import useOwnedRecord from './useOwnedRecord';

// Ugovori o nabavci cijele države (REQ-SW-1387). `contracts` je null dok ne stignu, pa spisak do tada koristi zbirnu stavku.
function useStateContracts(simulationId, stateId, reloadKey) {
  const { data, error, reload } = useOwnedRecord(() => fetchContracts(simulationId, { stateId }), `${simulationId}:${stateId}`, reloadKey);
  return { contracts: data ?? null, error, reload };
}

export default useStateContracts;
