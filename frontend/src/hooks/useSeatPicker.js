import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSeats } from '../api/simulationMultiplayerApi';
import { describeEntryError } from '../utils/partyEntryUi';
import { isFocusFree } from './useEntryFocus';
import useMenuKeyboard from './useMenuKeyboard';
import usePolledRecord from './usePolledRecord';

const SEAT_POLL_MS = 4000;
const NO_SEATS = Object.freeze([]);

// Izbor igrača (REQ-SW-583, REQ-SW-962): strelice biraju, Enter zauzima, a aktivno tuđe mjesto traži potvrdu.
// Fokus prati strelice; periodična provjera ga ne pomjera.
function useSeatPicker(simulationId, chooseSeat) {
  const { data, error: loadError, isRetrying, retry } = usePolledRecord(fetchSeats, simulationId, SEAT_POLL_MS);
  const [busySeat, setBusySeat] = useState(null);
  const [takingId, setTakingId] = useState(null);
  const [failure, setFailure] = useState(null);
  const isTaking = useRef(false);
  const rowRefs = useRef([]);
  const isReady = useRef(false);
  const skipFocus = useRef(false);
  const seats = data ?? NO_SEATS;

  const take = useCallback(async (seat, force = false) => {
    if (isTaking.current) return;
    isTaking.current = true;
    setTakingId(seat.id);
    try {
      await chooseSeat(seat.id, { force });
    } catch (error) {
      if (error.code === 'seat_busy') {
        setFailure(null);
        setBusySeat(seat);
      } else setFailure({ seat, force, message: describeEntryError(error) });
    } finally {
      isTaking.current = false;
      setTakingId(null);
    }
  }, [chooseSeat]);

  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(seats, { onActivate: take, isPaused: Boolean(busySeat) });

  // Prvi izbor je mjesto koje ovaj računar već drži.
  useEffect(() => {
    if (!seats.length || isReady.current) return;
    isReady.current = true;
    const mine = Math.max(0, seats.findIndex((seat) => seat.claim.state === 'mine'));
    skipFocus.current = mine !== 0 && !isFocusFree();
    setSelectedIndex(mine);
    if (isFocusFree()) rowRefs.current[mine]?.focus({ preventScroll: true });
  }, [seats, setSelectedIndex]);

  useEffect(() => {
    if (!isReady.current) return;
    if (skipFocus.current) skipFocus.current = false;
    else rowRefs.current[selectedIndex]?.focus();
  }, [selectedIndex]);

  return {
    seats, hasLoaded: data !== null, loadError, isRetrying, retry,
    selectedIndex, setSelectedIndex, rowRefs, take, takingId, failure, busySeat,
    confirmBusySeat: () => {
      setBusySeat(null);
      take(busySeat, true);
    },
    cancelBusySeat: () => setBusySeat(null)
  };
}

export default useSeatPicker;
