import { useCallback, useEffect, useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useEntryFocus from '../../hooks/useEntryFocus';
import { clearLobbyEntered, markLobbyEntered } from '../../utils/lobbyEntryUi';
import { prefetchGamePages } from '../../utils/lazyRoutes';
import { resolveEntryPhase } from '../../utils/partyEntryUi';
import PartyEntry from './PartyEntry';

// Okvir partije (HUD, traka, hronika, tutorijal) se montira tek kad igrač ima mjesto i kad je čekaonica prošla
// (REQ-SW-617, REQ-SW-962). GM partija prolazi čim se učita, a samostalna igra kad se mjesto samo zauzme.
function SimulationMultiplayerGate({ children }) {
  const multiplayer = useMultiplayer();
  const { simulationId, player } = multiplayer;
  const [, setEnteredVersion] = useState(0);
  const enter = useCallback(() => {
    if (!player) return;
    markLobbyEntered(simulationId, player.id);
    setEnteredVersion((version) => version + 1);
  }, [simulationId, player]);
  const playerId = player?.id ?? null;
  useEffect(() => () => {
    if (playerId !== null) clearLobbyEntered(simulationId, playerId);
  }, [simulationId, playerId]);
  const phase = resolveEntryPhase(multiplayer);
  useEntryFocus(phase);
  useEffect(() => {
    if (phase === 'game') prefetchGamePages();
  }, [phase]);

  return phase === 'game' ? children : <PartyEntry phase={phase} onStart={enter} />;
}

export default SimulationMultiplayerGate;
