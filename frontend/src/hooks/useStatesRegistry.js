import { useCallback, useMemo, useState } from 'react';
import { useMultiplayer } from '../context/MultiplayerContext';
import { readActiveState, resolveActiveState } from '../utils/activeStateUi';
import { screenRecords } from '../utils/screenRecords';
import { parentKey } from '../utils/statesRegistry/statesTree';
import { buildStandings } from '../utils/statesRegistry/statesStanding';
import { readOpenGroups, readShowsDetails, storeOpenGroups, storeShowsDetails } from '../utils/statesRegistry/statesViewMemory';
import useRetryableRecord from './useRetryableRecord';

const NO_VIEWER = () => Promise.resolve(null);

// Prikaz registra država (REQ-SW-1442): iz ugla koje države se gleda odnos, da li se vide budžet i vojska i koje su grupe
// otvorene. GM bez svoje države nema odnos i počinje sa otvorenim grupama, jer uređuje i republike.
function useStatesRegistry(simulationId, states, selectedId) {
  const { ownedStates, player, usesSeats, canUseGmTools } = useMultiplayer();
  const isGm = !usesSeats || canUseGmTools;
  const viewer = player ? resolveActiveState({ pathname: '', storedId: readActiveState(simulationId), ownedStates }) : null;
  const source = viewer ? screenRecords.relations(simulationId, viewer.id) : NO_VIEWER;
  const { record, error, reload } = useRetryableRecord(source, 'bez-drzave');
  const standings = useMemo(() => (viewer ? buildStandings(record, viewer.id) : null), [record, viewer?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [showsDetails, setDetails] = useState(readShowsDetails);
  const [openIds, setOpenIds] = useState(() => {
    const stored = readOpenGroups(simulationId) ?? new Set(isGm ? states.map(parentKey).filter(Boolean) : []);
    // Adresa sa izabranom republikom mora da je i pokaže.
    const selectedParent = parentKey(states.find((state) => String(state.id) === String(selectedId)) ?? {});
    return selectedParent ? new Set([...stored, selectedParent]) : stored;
  });
  const toggleDetails = useCallback(() => setDetails((value) => {
    storeShowsDetails(!value);
    return !value;
  }), []);
  const toggleGroup = useCallback((id) => setOpenIds((current) => {
    const next = new Set(current);
    if (!next.delete(String(id))) next.add(String(id));
    storeOpenGroups(simulationId, next);
    return next;
  }), [simulationId]);
  return { isGm, standings, error: viewer ? error : null, reload, showsDetails, toggleDetails, openIds, toggleGroup };
}

export default useStatesRegistry;
