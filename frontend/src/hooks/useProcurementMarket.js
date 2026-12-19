import { useRef } from 'react';
import { fetchMarketOffers, fetchMarketOverview, fetchNegotiations } from '../api/simulationProcurementApi';
import useOwnedRecord from './useOwnedRecord';

const NO_NEGOTIATIONS = Object.freeze([]);

async function loadMarket(simulationId, stateId) {
  const [offersData, negotiations, overview] = await Promise.all([
    fetchMarketOffers(simulationId, stateId || null),
    fetchNegotiations(simulationId, stateId ? { stateId } : {}),
    fetchMarketOverview(simulationId, stateId || null)
  ]);
  return { offersData, negotiations: negotiations ?? NO_NEGOTIATIONS, overview };
}

// Podaci marketa za izabranog kupca: ponude, pregovori i javni pregled trzista (REQ-SW-160, REQ-SW-171, REQ-SW-800).
// isLoading važi i za ponovno učitavanje, da "Pokušaj ponovo" ima stanje u toku (REQ-SW-1050); podaci istog kupca ostaju
// vidljivi. Ponude, pregovori i pregled pripadaju kupcu (REQ-SW-1203); spisak kupaca, kompanije i kalendar su isti za cijelu
// partiju, pa zaglavlje i izbor kupca rade i dok se novi kupac učitava.
function useProcurementMarket(simulationId, stateId) {
  const { data, isLoading, error, reload } = useOwnedRecord(
    () => loadMarket(simulationId, stateId), `${simulationId}:${stateId || ''}`
  );
  const party = useRef(null);
  if (data?.offersData) {
    const { buyers, companies, timeline } = data.offersData;
    party.current = { simulationId, buyers, companies, timeline };
  }
  const { buyers = null, companies = null, timeline = null } = party.current?.simulationId === simulationId ? party.current : {};

  return {
    offersData: data?.offersData ?? null,
    negotiations: data?.negotiations ?? NO_NEGOTIATIONS,
    overview: data?.overview ?? null,
    buyers, companies, timeline, isLoading, error, reload
  };
}

export default useProcurementMarket;
