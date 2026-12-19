import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, GameButton } from '../components/ui';
import { fetchSimulationById } from '../api/simulationsApi';
import SimulationMarketView from '../components/SimulationMarketView';
import useMarketBuyer from '../hooks/useMarketBuyer';
import useProcurementMarket from '../hooks/useProcurementMarket';

const CLOSED_MODAL = Object.freeze({ offer: null, negotiation: null });

// Vojni market ugovora (REQ-SW-160..164, REQ-SW-171, REQ-SW-256): kupac i kartica se cuvaju u URL-u (?state=&tab=).
// Učitavanje i greška sa "Pokušaj ponovo" i povratkom na Središte (REQ-SW-1050).
function SimulationMarketPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') ?? 'offers';
  const [simulation, setSimulation] = useState(null);
  const [simulationError, setSimulationError] = useState('');
  const [modal, setModal] = useState(CLOSED_MODAL);
  const selectBuyer = useCallback((value) => setSearchParams((previous) => {
    const next = new URLSearchParams(previous);
    next.set('state', value);
    return next;
  }, { replace: true }), [setSearchParams]);
  const requestedState = searchParams.get('state') ?? '';
  const market = useProcurementMarket(simulationId, requestedState === 'none' ? '' : requestedState);
  const { buyers, buyerStateId, chooseBuyer } = useMarketBuyer(simulationId, requestedState, market.buyers, selectBuyer);

  const loadSimulation = useCallback(() => {
    let isActive = true;
    setSimulationError('');
    fetchSimulationById(simulationId)
      .then((response) => { if (isActive) setSimulation(response); })
      .catch((loadError) => { if (isActive) setSimulationError(loadError.message); });
    return () => { isActive = false; };
  }, [simulationId]);

  useEffect(() => loadSimulation(), [loadSimulation]);
  // Zahtjev i pregovor pripadaju kupcu za kojeg su otvoreni (REQ-SW-1203).
  useEffect(() => setModal(CLOSED_MODAL), [requestedState]);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setSearchParams(next, { replace: true });
  };

  const handleChanged = async () => {
    await market.reload();
    fetchSimulationById(simulationId).then(setSimulation).catch(() => {});
  };

  const retry = () => {
    loadSimulation();
    return market.reload();
  };

  if (market.isLoading && !market.buyers) {
    return <LoadingState message="Učitavanje vojnog marketa…" />;
  }

  if (!market.buyers || simulationError) {
    return (
      <div className="market-command-page">
        <ErrorState title="Vojni market nije učitan" message={market.error || simulationError || 'Podaci marketa nisu stigli sa servera.'}
          onRetry={retry} isRetrying={market.isLoading}
          action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
      </div>
    );
  }

  return (
    <SimulationMarketView
      simulationId={simulationId}
      simulation={simulation}
      market={market}
      buyers={buyers}
      buyerStateId={buyerStateId}
      activeTab={activeTab}
      modal={modal}
      onBuyerChange={chooseBuyer}
      onTabChange={(tab) => updateParams({ tab })}
      onRequestOffer={(offer) => setModal({ offer, negotiation: null })}
      onOpenNegotiation={(negotiation) => setModal({ offer: null, negotiation })}
      onCloseModal={() => setModal(CLOSED_MODAL)}
      onChanged={handleChanged}
    />
  );
}

export default SimulationMarketPage;
