import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import DispatchFeed from '../components/headquarters/DispatchFeed';
import HeadquartersHero from '../components/headquarters/HeadquartersHero';
import InboundMailQueue from '../components/headquarters/InboundMailQueue';
import ModeGuide from '../components/headquarters/ModeGuide';
import MyStatePanel from '../components/headquarters/MyStatePanel';
import TopStatesGrid from '../components/headquarters/TopStatesGrid';
import { EmptyState, LoadingState, GameButton, StatTile } from '../components/ui';
import { fetchSimulationById } from '../api/simulationsApi';
import { useMultiplayer } from '../context/MultiplayerContext';
import useHeadquarters from '../hooks/useHeadquarters';
import { buildHeadquartersTiles } from '../utils/headquartersUi';
import { withFetchRetry } from '../utils/fetchRetry.js';
import { TOUR } from '../tutorial/tutorialTargets';

function useSimulationRecord(simulationId) {
  const [record, setRecord] = useState({ simulation: null, isLoading: true, error: '' });
  useEffect(() => {
    let isActive = true;
    withFetchRetry(() => fetchSimulationById(simulationId))
      .then((simulation) => {
        if (isActive) setRecord({ simulation, isLoading: false, error: '' });
      })
      .catch((error) => {
        if (isActive) setRecord((previous) => ({
          simulation: previous.simulation,
          isLoading: false,
          error: previous.simulation ? '' : error.message
        }));
      });
    return () => {
      isActive = false;
    };
  }, [simulationId]);
  return record;
}

// Pocetna partije je "Srediste" (REQ-SW-584, REQ-SW-600): hero sa jedinim dugmetom za potez, plocice, objasnjenje moda,
// panel "Moja drzava" za igraca, depese posljednjeg poteza i globalne top liste (samo GM, REQ-SW-602).
function SimulationHomePage() {
  const { simulationId } = useParams();
  const multiplayer = useMultiplayer();
  const { simulation, isLoading, error } = useSimulationRecord(simulationId);
  const isPlayer = multiplayer.usesSeats && Boolean(multiplayer.player);
  const headquarters = useHeadquarters(simulationId, { withSummary: isPlayer });

  if (isLoading) return <LoadingState message="Ucitavanje sredista..." />;
  if (error || !simulation) {
    return (
      <EmptyState
        title="Partija nije dostupna"
        message={error || 'Doslo je do greske prilikom ucitavanja partije.'}
        action={<GameButton to="/simulations">Ucitaj drugu partiju</GameButton>}
      />
    );
  }

  const ownedIds = isPlayer ? (multiplayer.ownedStates ?? []).map((state) => Number(state.id)) : null;
  const { summary, summaryError, summaryLoading, reloadSummary } = headquarters;
  const visibleSummary = summaryLoading || summaryError ? null : summary;
  const tiles = buildHeadquartersTiles(simulation.states, {
    ownedIds,
    warCount: visibleSummary ? visibleSummary.wars?.length ?? 0 : null
  });

  // Igrac (REQ-SW-602): prvo moja drzava, otvorene odluke, moji ratovi i Ready (u hero-u); globalne top liste
  // i objasnjenje moda ostaju ispod, a top liste samo u GM-u.
  return (
    <div className="hq-root" data-tour={TOUR.hq}>
      <HeadquartersHero simulation={simulation} simulationId={simulationId} />
      <section className="hq-tiles" aria-label={isPlayer ? 'Stanje mojih drzava' : 'Stanje svijeta'} data-tour={TOUR.hqTiles}>
        {tiles.map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} tone={tile.tone} />)}
      </section>
      {isPlayer ? null : <ModeGuide mode={simulation.mode} />}
      <div className={`hq-columns${isPlayer ? ' is-player' : ''}`}>
        {isPlayer ? (
          <MyStatePanel simulation={simulation} simulationId={simulationId} summary={visibleSummary}
            isLoading={summaryLoading} error={summaryError} onRetry={reloadSummary} />
        ) : null}
        <DispatchFeed feed={headquarters.feed} simulationId={simulationId} />
      </div>
      {isPlayer ? <ModeGuide mode={simulation.mode} /> : <TopStatesGrid states={simulation.states} />}
      {isPlayer ? (
        <InboundMailQueue
          simulationId={simulationId}
          summary={headquarters.summary}
          turnNumber={multiplayer.status?.turnNumber ?? simulation.turnNumber}
        />
      ) : null}
    </div>
  );
}

export default SimulationHomePage;
