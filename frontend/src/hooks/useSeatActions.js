import { useCallback, useEffect, useMemo, useState } from 'react';
import { claimSeat, releaseSeat } from '../api/simulationMultiplayerApi';
import { writeSeat } from '../utils/multiplayerSeat';

// Izlazak ne čeka vezu koja ne odgovara; mjesto se tada oslobađa istekom prisustva (REQ-SW-1188).
const RELEASE_TIMEOUT_MS = 10000;

// Zauzimanje sjedista u provideru (REQ-SW-583): izbor zauzima sjediste na backendu (aktivno tudje -> greska
// seat_busy, pa "Preuzmi mjesto" salje force), "Promijeni igrača" ga oslobadja, a kada heartbeat javi da je drugi racunar
// preuzeo sjediste, igrac se vraca na izbor, a `lostSeat` ({ id, name }) kaze koje je mjesto izgubio.
function useSeatActions(simulationId, { player, seatState }) {
  const [lostSeat, setLostSeat] = useState(null);

  const chooseSeat = useCallback(async (playerId, { force = false } = {}) => {
    await claimSeat(simulationId, playerId, { force });
    setLostSeat(null);
    writeSeat(simulationId, playerId);
  }, [simulationId]);

  const leaveSeat = useCallback(async () => {
    if (player) await releaseSeat(simulationId, player.id, { signal: AbortSignal.timeout(RELEASE_TIMEOUT_MS) }).catch(() => null);
    writeSeat(simulationId, null);
  }, [player, simulationId]);

  useEffect(() => {
    if (seatState !== 'busy' || !player) return;
    setLostSeat({ id: player.id, name: player.name });
    writeSeat(simulationId, null);
  }, [player, seatState, simulationId]);

  return useMemo(() => ({ chooseSeat, leaveSeat, lostSeat }), [chooseSeat, leaveSeat, lostSeat]);
}

export default useSeatActions;
