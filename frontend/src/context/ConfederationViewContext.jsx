import { createContext, useContext } from 'react';
import { useMultiplayer } from './MultiplayerContext';
import { cityPath } from '../utils/cityEconomyUi';

export const CONFEDERATION_PAYER_PARAM = 'payer';
export const CONFEDERATION_PAYER = 'confederation';

const ConfederationViewContext = createContext(null);

// Na stranici konfederacije gradovi clanica su njeni: otvaraju se kao gradovi konfederacije i ona u njih ulaze (REQ-SW-461).
export function ConfederationViewProvider({ confederationId, children }) {
  return <ConfederationViewContext.Provider value={confederationId ?? null}>{children}</ConfederationViewContext.Provider>;
}

export function useCityLink() {
  const confederationId = useContext(ConfederationViewContext);
  const { ownsState } = useMultiplayer();
  if (!confederationId) {
    return { cityHref: cityPath, canOpenCity: ownsState };
  }
  return {
    cityHref: (simulationId, cityId) => `${cityPath(simulationId, cityId)}?${CONFEDERATION_PAYER_PARAM}=${CONFEDERATION_PAYER}`,
    canOpenCity: (stateId) => ownsState(confederationId) || ownsState(stateId)
  };
}
