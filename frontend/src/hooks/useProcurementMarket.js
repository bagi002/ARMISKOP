import { useCallback, useEffect, useState } from 'react';
import { fetchMarketOffers, fetchMarketOverview, fetchNegotiations } from '../api/simulationProcurementApi';

// Podaci marketa za izabranog kupca: ponude, pregovori i javni pregled trzista (REQ-SW-160, REQ-SW-171, REQ-SW-800).
// isLoading važi i za ponovno učitavanje, da "Pokušaj ponovo" ima stanje u toku (REQ-SW-1050); podaci ostaju vidljivi.
function useProcurementMarket(simulationId, stateId) {
  const [data, setData] = useState({ offersData: null, negotiations: [], overview: null });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      const filters = stateId ? { stateId } : {};
      const [offersData, negotiations, overview] = await Promise.all([
        fetchMarketOffers(simulationId, stateId || null),
        fetchNegotiations(simulationId, filters),
        fetchMarketOverview(simulationId, stateId || null)
      ]);
      setData({ offersData, negotiations: negotiations ?? [], overview });
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setIsLoading(false);
    }
  }, [simulationId, stateId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...data, isLoading, error, reload };
}

export default useProcurementMarket;
