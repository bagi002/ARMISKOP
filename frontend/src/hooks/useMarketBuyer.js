import { useEffect, useMemo } from 'react';
import { useMultiplayer } from '../context/MultiplayerContext';

const NO_BUYER = 'none';

function storageKey(simulationId) {
  return `armiskop.market.buyer.${simulationId}`;
}

function readStoredBuyer(simulationId) {
  try { return window.localStorage.getItem(storageKey(simulationId)) ?? ''; } catch { return ''; }
}

function storeBuyer(simulationId, value) {
  try { window.localStorage.setItem(storageKey(simulationId), value); } catch { /* localStorage nije dostupan */ }
}

// Kupac na marketu: ?state iz URL-a, inace poslednji izabrani ili prva drzava igraca (REQ-SW-256).
function useMarketBuyer(simulationId, requestedState, allBuyers, onSelect, armies, requestedArmy) {
  const multiplayer = useMultiplayer();
  const buyers = useMemo(
    () => (multiplayer.usesSeats ? (allBuyers ?? []).filter((buyer) => multiplayer.ownsState(buyer.id)) : allBuyers ?? []),
    [allBuyers, multiplayer]
  );
  const buyerStateId = requestedState === NO_BUYER ? '' : requestedState;

  useEffect(() => {
    if (requestedState || !allBuyers || !armies || multiplayer.isLoading) return;
    const stored = readStoredBuyer(simulationId);
    const armed = new Set(armies.map(({ stateId }) => Number(stateId)));
    const target = armies.find(({ id }) => String(id) === requestedArmy);
    const preferred = buyers.find((buyer) => Number(buyer.id) === Number(target?.stateId))
      ?? buyers.find((buyer) => String(buyer.id) === stored)
      ?? buyers.find((buyer) => armed.has(Number(buyer.id))) ?? buyers[0];
    if (preferred) onSelect(String(preferred.id));
  }, [allBuyers, armies, buyers, multiplayer.isLoading, onSelect, requestedArmy, requestedState, simulationId]);

  const chooseBuyer = (value) => {
    const next = value || NO_BUYER;
    storeBuyer(simulationId, value || '');
    onSelect(next);
  };

  return { buyers, buyerStateId, chooseBuyer };
}

export default useMarketBuyer;
