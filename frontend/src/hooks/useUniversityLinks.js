import { useMemo } from 'react';
import { CONFEDERATION_PAYER, CONFEDERATION_PAYER_PARAM } from '../context/ConfederationViewContext';
import { useMultiplayer } from '../context/MultiplayerContext';
import { universityCityPath } from '../utils/educationDirectoryUi';

const CONFEDERATION_PARAMS = { [CONFEDERATION_PAYER_PARAM]: CONFEDERATION_PAYER };

// Koje univerzitete igrač smije otvoriti i kuda vode (REQ-SW-1194). Isto pravilo kao na serveru: svoj grad ili grad
// članice konfederacije koju vodi; grad članice se otvara kao grad konfederacije, pa ona i plaća (REQ-SW-461).
function useUniversityLinks(simulationId, returnTo) {
  const { ownsState, ownsCityState } = useMultiplayer();
  return useMemo(() => {
    const href = (university, selection) => universityCityPath(simulationId, university, typeof returnTo === 'function' ? returnTo(university.id) : returnTo, {
      ...selection, ...(ownsState(university.stateId) ? null : CONFEDERATION_PARAMS)
    });
    return {
      canOpen: (university) => ownsCityState(university.stateId),
      cityHref: (university) => href(university, {}),
      universityHref: (university) => href(university, { tab: 'universities', university: String(university.id) })
    };
  }, [simulationId, returnTo, ownsState, ownsCityState]);
}

export default useUniversityLinks;
