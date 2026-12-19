import { useCallback, useEffect, useState } from 'react';
import { describeEntryError } from '../utils/partyEntryUi';

// Samostalna igra (REQ-SW-580, REQ-SW-962): jedino mjesto se zauzima samo pri ulasku. Greška ostaje vidljiva dok ponovni
// pokušaj ne uspije, a mjesto koje je preuzeo drugi računar ne otima se nazad bez odluke igrača.
function useAutoSeat(autoSeatId, { isLost, chooseSeat }) {
  const [autoSeatError, setError] = useState('');
  const [isClaimingSeat, setClaiming] = useState(false);

  const claimAutoSeat = useCallback(async () => {
    if (!autoSeatId) return;
    setClaiming(true);
    try {
      await chooseSeat(autoSeatId, { force: true });
      setError('');
    } catch (error) {
      setError(describeEntryError(error));
    } finally {
      setClaiming(false);
    }
  }, [autoSeatId, chooseSeat]);

  useEffect(() => {
    if (autoSeatId && !isLost) claimAutoSeat();
  }, [autoSeatId, claimAutoSeat, isLost]);

  return { autoSeatError, isClaimingSeat, claimAutoSeat };
}

export default useAutoSeat;
