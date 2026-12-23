import { useEffect, useRef, useState } from 'react';
import { fetchOpenPendingDecisions } from '../api/simulationGovernmentApi';
import { fetchCommandSummary } from '../api/simulationMultiplayerApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import { OPEN_ITEMS_CHANGED_EVENT } from '../utils/dispatchUi';
import { resolveExpiringTurnItems } from '../utils/endTurnCheckUi';
import { splitProposals } from '../utils/multiplayerOwnershipUi';

// Pozadinsko učitavanje stavki koje ističu u tekućem potezu (REQ-SW-1394, #901).
// Ako podaci nisu učitani ili zahtjev ne uspije, potez nikada nije blokiran.
function useEndTurnCheck({ simulationId, player, players, ownedStates, status }) {
  const [summary, setSummary] = useState(null);
  const [version, setVersion] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const pendingActionRef = useRef(null);
  const turnNumber = status?.turnNumber;
  const hasTurn = Number.isFinite(Number(turnNumber));

  useEffect(() => {
    if (!simulationId || !player || !hasTurn) return undefined;
    let active = true;
    Promise.all([
      fetchCommandSummary(simulationId),
      fetchOpenPendingDecisions(simulationId).then((record) => record.pending).catch(() => null)
    ])
      .then(([cmdSummary, decisions]) => {
        if (active && cmdSummary) setSummary({ ...cmdSummary, decisions });
      })
      .catch(() => {
        if (active) setSummary(null);
      });
    return () => { active = false; };
  }, [hasTurn, player, simulationId, turnNumber, version]);

  useEffect(() => {
    if (!simulationId || !hasTurn) return undefined;
    const onRefresh = (event) => {
      if (Number(event.detail?.simulationId) === Number(simulationId)) {
        setVersion((current) => current + 1);
      }
    };
    globalThis.addEventListener(TURN_ADVANCED_EVENT, onRefresh);
    globalThis.addEventListener(OPEN_ITEMS_CHANGED_EVENT, onRefresh);
    return () => {
      globalThis.removeEventListener(TURN_ADVANCED_EVENT, onRefresh);
      globalThis.removeEventListener(OPEN_ITEMS_CHANGED_EVENT, onRefresh);
    };
  }, [hasTurn, simulationId]);

  const proposals = status?.proposals && player ? splitProposals(status.proposals, player.id).awaitingMe : null;
  const ownedIds = (ownedStates ?? []).map((state) => Number(state.id));
  const expiring = resolveExpiringTurnItems({
    summary, proposals, players, ownedIds, playerId: player?.id ?? null, simulationId, turnNumber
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
