import { useCallback, useEffect, useMemo, useState } from 'react';
import { claimSeat, releaseSeat } from '../api/simulationMultiplayerApi';
import { writeSeat } from '../utils/multiplayerSeat';

// Zauzimanje sjedista u provideru (REQ-SW-583): izbor zauzima sjediste na backendu (aktivno tudje -> greska
// seat_busy, pa "Ipak udji" salje force), "Promeni" ga oslobadja, a kada heartbeat javi da je drugi racunar
// preuzeo sjediste, igrac se vraca na izbor sa porukom.
function useSeatActions(simulationId, { player, seatState }) {
  const [seatNotice, setSeatNotice] = useState('');

  const chooseSeat = useCallback(async (playerId, { force = false } = {}) => {
    await claimSeat(simulationId, playerId, { force });
    setSeatNotice('');
    writeSeat(simulationId, playerId);
  }, [simulationId]);

  const leaveSeat = useCallback(async () => {
    if (player) await releaseSeat(simulationId, player.id).catch(() => null);
    writeSeat(simulationId, null);
  }, [player, simulationId]);

  useEffect(() => {
    if (seatState !== 'busy' || !player) return;
    setSeatNotice(`Sjediste "${player.name}" je preuzeo drugi racunar.`);
    writeSeat(simulationId, null);
  }, [player, seatState, simulationId]);

  return useMemo(() => ({ chooseSeat, leaveSeat, seatNotice }), [chooseSeat, leaveSeat, seatNotice]);
}

export default useSeatActions;
