import { useEffect, useState } from 'react';
import { fetchStateFinances } from '../api/simulationStateFinanceApi';
import { resolveSettlement } from '../utils/stateEconomyViewUi';

// Budzet izabrane drzave poslije obracuna (REQ-SW-954), kao na Pregledu "Moje drzave". Sazetak je dodatak:
// dok se ne ucita ili ako zahtjev ne uspije vraca null i Srediste ga ne prikazuje.
function useStateSettlement(simulationId, stateId, { enabled }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled || !stateId) return undefined;
    let isActive = true;
    fetchStateFinances(simulationId, stateId)
      .then((record) => isActive && setResult({ stateId, settlement: resolveSettlement(record) }))
      .catch(() => isActive && setResult(null));
    return () => { isActive = false; };
  }, [enabled, simulationId, stateId]);
  return result?.stateId === stateId ? result.settlement : null;
}

export default useStateSettlement;
