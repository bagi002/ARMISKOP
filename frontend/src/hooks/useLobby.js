import { fetchLobby } from '../api/simulationMultiplayerApi';
import usePolledRecord from './usePolledRecord';

const LOBBY_POLL_MS = 2000;

// Stanje cekaonice (REQ-SW-617): provjera svake 2 s je i heartbeat mog sjedista.
function useLobby(simulationId) {
  const { data: lobby, ...rest } = usePolledRecord(fetchLobby, simulationId, LOBBY_POLL_MS);
  return { lobby, ...rest };
}

export default useLobby;
