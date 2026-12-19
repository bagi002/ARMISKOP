import { useEffect, useMemo } from 'react';
import {
  orderActiveFirst, ownedStateFromPath, readActiveState, resolveActiveState, storeActiveState
} from '../utils/activeStateUi';

// Izabrana drzava igraca (REQ-SW-953): stranica svoje drzave postavlja izbor, ostali ekrani ga zadrzavaju.
function useActiveState(simulationId, pathname, ownedStates) {
  const visitedId = ownedStateFromPath(pathname, ownedStates)?.id ?? null;
  useEffect(() => {
    if (visitedId) storeActiveState(simulationId, visitedId);
  }, [simulationId, visitedId]);

  return useMemo(() => {
    const activeState = resolveActiveState({ pathname, storedId: readActiveState(simulationId), ownedStates });
    return { activeState, orderedStates: orderActiveFirst(ownedStates, activeState) };
  }, [ownedStates, pathname, simulationId]);
}

export default useActiveState;
