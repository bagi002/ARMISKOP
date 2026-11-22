import { useEffect, useState } from 'react';
import { fetchLobby } from '../api/simulationMultiplayerApi';

const LOBBY_POLL_MS = 2000;

// Stanje cekaonice (REQ-SW-617): provjera svake 2 s je i heartbeat mog sjedista.
function useLobby(simulationId, isActive) {
  const [lobby, setLobby] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!isActive) return undefined;
    let alive = true;
    const load = () => fetchLobby(simulationId)
      .then((next) => { if (alive) { setLobby(next); setError(''); } })
      .catch((loadError) => alive && setError(loadError.message));
    load();
    const timer = setInterval(load, LOBBY_POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [simulationId, isActive]);
  return { lobby, error };
}

export default useLobby;
