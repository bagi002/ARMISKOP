import { useEffect, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';
import { resolveSettlement } from '../utils/stateEconomyViewUi';

// Budzet izabrane drzave poslije obracuna (REQ-SW-954), kao na Pregledu "Moje drzave". Sazetak je dodatak:
// dok se ne ucita ili ako zahtjev ne uspije vraca null i Srediste ga ne prikazuje.
function useStateSettlement(simulationId, stateId, { enabled }) {
  const [result, setResult] = useState(() => {
    const known = enabled && stateId ? readScreenRecord(screenRecords.finances(simulationId, stateId)) : null;
    return known ? { stateId, settlement: resolveSettlement(known) } : null;
  });
  useEffect(() => {
    if (!enabled || !stateId) return undefined;
    let isActive = true;
    loadScreenRecord(screenRecords.finances(simulationId, stateId), { recent: true })
      .then((record) => isActive && setResult({ stateId, settlement: resolveSettlement(record) }))
      .catch(() => isActive && setResult(null));
    return () => { isActive = false; };
  }, [enabled, simulationId, stateId]);
  return result?.stateId === stateId ? result.settlement : null;
}

export default useStateSettlement;
