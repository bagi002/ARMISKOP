import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { StyleScope } from '../components/komanda';
import { useMultiplayer } from '../context/MultiplayerContext';
import useUiModule from '../hooks/useUiModule';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import { ErrorState, LoadingState, GameButton } from '../components/ui';
import useScreenRecord from '../hooks/useScreenRecord';
import { screenRecords } from '../utils/screenRecords';
import SimulationMarketView from '../components/SimulationMarketView';
import useMarketBuyer from '../hooks/useMarketBuyer';
import useProcurementMarket from '../hooks/useProcurementMarket';
import useTenders from '../hooks/useTenders';
import { marketArmyReturn, resolveMarketArmy } from '../utils/marketArmyContext';

const CLOSED_MODAL = Object.freeze({ offer: null, negotiation: null });
const NO_ARMIES = Object.freeze([]);

// Vojni market ugovora (REQ-SW-160..164, REQ-SW-171, REQ-SW-256): kupac i kartica se cuvaju u URL-u (?state=&tab=).
// Učitavanje i greška sa "Pokušaj ponovo" i povratkom na Središte (REQ-SW-1050).
function MarketWorkspace({ simulationId, desk }) {
  const { isLoading: seatLoading, loadError, reloadOwnership, usesSeats, ownsState } = useMultiplayer();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') ?? 'offers';
  const { record: simulation, setRecord: setSimulation, loadRecord } = useScreenRecord(screenRecords.simulation(simulationId));
  const [simulationError, setSimulationError] = useState('');
  const [modal, setModal] = useState(CLOSED_MODAL);
  const selectBuyer = useCallback((value) => setSearchParams((previous) => {
    const next = new URLSearchParams(previous);
    next.set('state', value);
    if (previous.has('state')) next.delete('army');
    next.delete('tender');
    next.delete('newTender');
    next.delete('scope');
    next.delete('tenderScope');
    next.delete('negotiationScope');
    next.delete('negotiation');
    return next;
  }, { replace: true }), [setSearchParams]);
  const requestedState = searchParams.get('state') ?? '';
  const canUseBuyer = /^[1-9]\d*$/.test(requestedState) && !seatLoading && (!usesSeats || ownsState(Number(requestedState)));
  const effectiveState = canUseBuyer ? requestedState : requestedState ? 'none' : '';
  const market = useProcurementMarket(simulationId, canUseBuyer ? requestedState : '');
  const requestedArmy = searchParams.get('army');
  const armies = simulation ? simulation.armies ?? NO_ARMIES : null;
  const { buyers, buyerStateId, chooseBuyer } = useMarketBuyer(simulationId, effectiveState, market.buyers, selectBuyer, armies, requestedArmy);
  const armyTarget = resolveMarketArmy(armies ?? NO_ARMIES, buyerStateId, requestedArmy);

  const loadSimulation = useCallback(() => {
    let isActive = true;
    setSimulationError('');
    loadRecord()
      .then((response) => { if (isActive) setSimulation(response); })
      .catch((loadError) => { if (isActive) setSimulationError(loadError.message); });
    return () => { isActive = false; };
  }, [loadRecord, setSimulation]);

  useEffect(() => loadSimulation(), [loadSimulation]);
  // Zahtjev i pregovor pripadaju kupcu za kojeg su otvoreni (REQ-SW-1203).
  useEffect(() => setModal(CLOSED_MODAL), [buyerStateId]);

  const handleChanged = async () => {
    await market.reload();
    loadRecord().then(setSimulation).catch(() => {});
  };
  const tenderRecord = useTenders(simulationId, buyerStateId, handleChanged);

  // Na Komandnom stolu traženi pregovor je izabran red spiska „U toku“, a ne prozor (REQ-SW-1458).
  const requestedNegotiation = desk ? 0 : Number(searchParams.get('negotiation'));
  useEffect(() => {
    if (!Number.isInteger(requestedNegotiation) || requestedNegotiation <= 0) return;
    const match = (market.negotiations ?? []).find((entry) => Number(entry.id) === requestedNegotiation);
    if (match) setModal({ offer: null, negotiation: match, buyerStateId });
  }, [buyerStateId, market.negotiations, requestedNegotiation]);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setSearchParams(next, { replace: true });
  };

  const retry = () => {
    loadSimulation();
    if (loadError) reloadOwnership();
    return market.reload();
  };

  if ((market.isLoading && !market.buyers) || (seatLoading && !loadError)) {
    return <LoadingState message={desk ? 'Učitavanje nabavke…' : 'Učitavanje vojnog marketa…'} />;
  }

  if (!market.buyers || simulationError || loadError) {
    return (
      <div className="market-command-page">
        <ErrorState title={desk ? 'Nabavka nije učitana' : 'Vojni market nije učitan'} message={loadError || market.error || simulationError || 'Podaci marketa nisu stigli sa servera.'}
          onRetry={retry} isRetrying={market.isLoading}
          action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
      </div>
    );
  }

  return (
    <SimulationMarketView
      simulationId={simulationId}
      simulation={simulation}
      market={market} desk={desk} tenderRecord={tenderRecord}
      buyers={buyers}
      buyerStateId={buyerStateId}
      armyTarget={armyTarget}
      armyReturn={desk ? marketArmyReturn(searchParams, simulationId) : null}
      activeTab={activeTab}
      modal={modal.buyerStateId === buyerStateId ? modal : CLOSED_MODAL}
      onBuyerChange={chooseBuyer}
      onArmyChange={(army) => updateParams({ army })}
      onTabChange={(tab) => updateParams({ tab })}
      onStartTender={(category) => updateParams({ tab: 'tenders', newTender: category || '1' })}
      onRequestOffer={(offer) => setModal({ offer, negotiation: null, buyerStateId })}
      onOpenNegotiation={(negotiation) => setModal({ offer: null, negotiation, buyerStateId })}
      onCloseModal={() => {
        setModal(CLOSED_MODAL);
        if (searchParams.has('negotiation')) updateParams({ negotiation: '' });
      }}
      onChanged={handleChanged}
    />
  );
}

function SimulationMarketPage() {
  const { simulationId } = useParams();
  const desk = useUiModule('market');
  usePublishDeskShell(desk);
  return (
    <StyleScope active={desk} className={desk ? 'ks-market-screen' : ''}>
      <MarketWorkspace key={simulationId} simulationId={simulationId} desk={desk} />
    </StyleScope>
  );
}

export default SimulationMarketPage;
