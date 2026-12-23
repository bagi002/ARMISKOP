import { useRef, useState } from 'react';
import { resolveExpiringTurnItems } from '../utils/endTurnCheckUi';
import { headquartersReturnHref } from '../utils/headquartersReturnUi';
import useTurnTasks from './useTurnTasks';

// Stavke koje ističu u tekućem potezu (REQ-SW-1395, #901) sa zajedničkog spiska „Za ovaj potez“ (REQ-SW-1401).
// Ako podaci nisu učitani ili zahtjev ne uspije, potez nikada nije blokiran.
function useEndTurnCheck({ simulationId, status }) {
  const [isOpen, setIsOpen] = useState(false);
  const pendingActionRef = useRef(null);
  const { groups, summary } = useTurnTasks(simulationId, { withLists: false });
  const expiring = resolveExpiringTurnItems({
    groups, simulationId, listTurn: summary?.tasks?.turnNumber, turnNumber: status?.turnNumber,
    getReturn: (key) => headquartersReturnHref({ simulationId, search: '' }, key)
  });

  const close = () => {
    setIsOpen(false);
    pendingActionRef.current = null;
    globalThis.document?.querySelector?.('.gs-turn-button')?.focus?.();
  };

  const guard = (action) => {
    if (!action) return;
    if (expiring.total > 0) {
      pendingActionRef.current = action;
      setIsOpen(true);
      return;
    }
    action();
  };

  const confirm = () => {
    const action = pendingActionRef.current;
    setIsOpen(false);
    pendingActionRef.current = null;
    action?.();
  };

  return { ...expiring, isOpen, close, guard, confirm };
}

export default useEndTurnCheck;
