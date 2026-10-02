import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationById } from '../api/simulationsApi';
import SimulationMarketView from '../components/SimulationMarketView';
import useProcurementMarket from '../hooks/useProcurementMarket';

// Vojni market ugovora (REQ-SW-160..164, REQ-SW-171): kupac i kartica se cuvaju u URL-u (?state=&tab=).
function SimulationMarketPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const buyerStateId = searchParams.get('state') ?? '';
  const activeTab = searchParams.get('tab') ?? 'offers';
  const [simulation, setSimulation] = useState(null);
  const [simulationError, setSimulationError] = useState('');
  const [modal, setModal] = useState({ offer: null, negotiation: null });
  const market = useProcurementMarket(simulationId, buyerStateId);

  useEffect(() => {
    let isActive = true;
    fetchSimulationById(simulationId)
      .then((response) => { if (isActive) setSimulation(response); })
      .catch((loadError) => { if (isActive) setSimulationError(loadError.message); });
    return () => { isActive = false; };
  }, [simulationId]);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setSearchParams(next, { replace: true });
  };

  const handleChanged = async () => {
    await market.reload();
    fetchSimulationById(simulationId).then(setSimulation).catch(() => {});
  };

  if (market.isLoading && !market.offersData) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje vojnog marketa...</p></section>;
  }

  if (!market.offersData || simulationError) {
    return (
      <section className="panel-card">
        <h1>Vojni market nije dostupan</h1>
        <p className="form-message error">{market.error || simulationError || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  return (
    <SimulationMarketView
      simulationId={simulationId}
      simulation={simulation}
      market={market}
      buyerStateId={buyerStateId}
      activeTab={activeTab}
      modal={modal}
      onBuyerChange={(stateId) => updateParams({ state: stateId })}
      onTabChange={(tab) => updateParams({ tab })}
      onRequestOffer={(offer) => setModal({ offer, negotiation: null })}
      onOpenNegotiation={(negotiation) => setModal({ offer: null, negotiation })}
      onCloseModal={() => setModal({ offer: null, negotiation: null })}
      onChanged={handleChanged}
    />
  );
}

export default SimulationMarketPage;
