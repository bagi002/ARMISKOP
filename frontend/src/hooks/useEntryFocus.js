import { useEffect, useRef } from 'react';
import { ENTRY_TITLE_ID, resolveEntryFocus } from '../utils/partyEntryUi';

// Fokus je slobodan dok ga igrač nije sam postavio na neku kontrolu.
function isFocusFree() {
  const active = document.activeElement;
  return !active || active === document.body || active.id === ENTRY_TITLE_ID;
}

// Stabilan fokus pri prelazu izbor igrača -> čekaonica -> partija (REQ-SW-962).
function useEntryFocus(phase) {
  const previous = useRef(null);
  useEffect(() => {
    const target = resolveEntryFocus(previous.current, phase);
    previous.current = phase;
    if (target && isFocusFree()) document.getElementById(target)?.focus({ preventScroll: true });
  }, [phase]);
}

export { isFocusFree };
export default useEntryFocus;
