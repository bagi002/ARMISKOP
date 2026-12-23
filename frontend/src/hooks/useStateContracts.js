import { screenRecords } from '../utils/screenRecords';
import useOwnedRecord from './useOwnedRecord';

// Ugovori o nabavci cijele države (REQ-SW-1387). `contracts` je null dok ne stignu, pa spisak do tada koristi zbirnu stavku.
function useStateContracts(simulationId, stateId, reloadKey) {
  const { data, error, reload } = useOwnedRecord(screenRecords.stateContracts(simulationId, stateId), reloadKey);
  return { contracts: data ?? null, error, reload };
}

export default useStateContracts;
