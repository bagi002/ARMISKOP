import { createContext, useContext } from 'react';
import { useMultiplayer } from './MultiplayerContext';
import { cityPath } from '../utils/cityEconomyUi';
import { withReturnPath } from '../utils/cityReturnPath';

export const CONFEDERATION_PAYER_PARAM = 'payer';
export const CONFEDERATION_PAYER = 'confederation';

const ConfederationViewContext = createContext(null);
const CityReturnContext = createContext(null);

// Na stranici konfederacije gradovi clanica su njeni: otvaraju se kao gradovi konfederacije i ona u njih ulaze (REQ-SW-461).
export function ConfederationViewProvider({ confederationId, children }) {
  return <ConfederationViewContext.Provider value={confederationId ?? null}>{children}</ConfederationViewContext.Provider>;
}

// Linkovi gradova unutar providera nose povratnu adresu (kartica Gradovi sa filterima; REQ-SW-511).
export function CityReturnProvider({ returnTo, children }) {
  return <CityReturnContext.Provider value={returnTo ?? null}>{children}</CityReturnContext.Provider>;
}

// Isto pravilo kao na serveru (REQ-SW-1221): igrac otvara svoj grad i grad clanice konfederacije koju vodi; grad clanice
// se otvara kao grad konfederacije (?payer=confederation), jer server ulaganja igraca KF prima samo kada ih ona placa.
export function useCityLink() {
  const confederationId = useContext(ConfederationViewContext);
  const returnTo = useContext(CityReturnContext);
  const { ownsState, ownsCityState } = useMultiplayer();
  const returnForCity = (cityId) => typeof returnTo === 'function' ? returnTo(cityId) : returnTo;
  const asConfederation = (simulationId, cityId) => `${cityPath(simulationId, cityId)}?${CONFEDERATION_PAYER_PARAM}=${CONFEDERATION_PAYER}`;
  if (!confederationId) {
    return {
      cityHref: (simulationId, cityId, stateId) => withReturnPath(
        ownsState(stateId) ? cityPath(simulationId, cityId) : asConfederation(simulationId, cityId), returnForCity(cityId)
      ),
      canOpenCity: ownsCityState
    };
  }
  return {
    cityHref: (simulationId, cityId) => withReturnPath(asConfederation(simulationId, cityId), returnForCity(cityId)),
    canOpenCity: (stateId) => ownsState(confederationId) || ownsState(stateId)
  };
}
