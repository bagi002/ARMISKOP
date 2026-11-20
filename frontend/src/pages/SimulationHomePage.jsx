import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import TopStatesPanel from '../components/TopStatesPanel';
import BattleRoundApprovalModal from '../components/BattleRoundApprovalModal';
import { fetchSimulationById } from '../api/simulationsApi';
import useNextTurnApproval from '../hooks/useNextTurnApproval';
import usePendingDecisionQueue from '../hooks/usePendingDecisionQueue';
import MultiplayerReadyButton from '../components/multiplayer/MultiplayerReadyButton';
import PendingDecisionQueueModal from '../components/government/PendingDecisionQueueModal';
import { useMultiplayer } from '../context/MultiplayerContext';
import { resolveCurrentMonthName, resolveCurrentYear } from '../utils/simulationDate';
import { formatRoundedCurrency, formatRoundedNumber } from '../utils/displayNumber';

function SimulationHomePage() {
  const { simulationId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const handleTurnAdvanced = useCallback((updatedSimulation) => setSimulation(updatedSimulation), []);
  const nextTurn = useNextTurnApproval(simulationId, handleTurnAdvanced);
  const pendingQueue = usePendingDecisionQueue(simulationId);
  const { isMultiplayer } = useMultiplayer();

  useEffect(() => {
    let isActive = true;

    async function loadSimulation() {
      try {
        const response = await fetchSimulationById(simulationId);

        if (!isActive) {
          return;
        }

        setSimulation(response);
        setError('');
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setError(loadError.message);
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadSimulation();

    return () => {
      isActive = false;
    };
  }, [simulationId]);

  const top = useMemo(() => {
    const states = simulation?.states ?? [];
    const topBy = (read) => [...states].sort((left, right) => read(right) - read(left)).slice(0, 3);
    return {
      budget: topBy((state) => state.startingBudgetEur),
      territory: topBy((state) => state.territoryKm2),
      points: topBy((state) => state.points),
      knowledge: topBy((state) => state.knowledgeIndex ?? 0)
    };
  }, [simulation]);

  const currentMonthName = simulation ? resolveCurrentMonthName(simulation.currentMonth) : 'Januar';
  const currentYear = simulation ? resolveCurrentYear(simulation) : null;

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje simulacije...</p>
      </section>
    );
  }

  if (error || !simulation) {
    return (
      <section className="panel-card">
        <h1>Simulacija nije dostupna</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja simulacije.'}</p>
        <Link to="/simulations" className="button secondary">
          Nazad na pregled simulacija
        </Link>
      </section>
    );
  }

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="home" />

      <div className="simulation-main-content">
        <PageHero
          title={simulation.name}
          description={`${currentMonthName} ${currentYear}.`}
          titleAction={isMultiplayer ? <MultiplayerReadyButton /> : (
            <button type="button" className="button primary next-turn-button" onClick={nextTurn.startNextTurn} disabled={nextTurn.isAdvancing}>
              {nextTurn.isAdvancing ? 'Obrada poteza...' : 'Sledeci potez'}
            </button>
          )}
        />

        {nextTurn.error ? <p className="form-message error">{nextTurn.error}</p> : null}

        {nextTurn.preview ? (
          <BattleRoundApprovalModal
            preview={nextTurn.preview}
            draft={nextTurn.draft}
            onDraftChange={nextTurn.setDraft}
            approvalError={nextTurn.approvalError}
            isBusy={nextTurn.isAdvancing}
            onApprove={nextTurn.approve}
            onClose={nextTurn.cancel}
          />
        ) : null}

        {!nextTurn.preview && pendingQueue.queue.length > 0 ? (
          <PendingDecisionQueueModal
            simulationId={simulationId}
            queue={pendingQueue.queue}
            onResolved={pendingQueue.resolveCurrent}
            onClose={pendingQueue.dismiss}
          />
        ) : null}
        {pendingQueue.error ? <p className="form-message error">{pendingQueue.error}</p> : null}

        <section className="simulation-overview-grid">
          <article className="panel-card summary-panel">
            <h2>Osnovni pregled</h2>
            <div className="summary-stat-grid">
              <div className="summary-stat">
                <span>Naziv simulacije</span>
                <strong>{simulation.name}</strong>
              </div>
              <div className="summary-stat">
                <span>Datum</span>
                <strong>
                  {currentMonthName} {currentYear}
                </strong>
              </div>
              <div className="summary-stat">
                <span>Broj drzava</span>
                <strong>{simulation.stateCount ?? simulation.states.length}</strong>
              </div>
              <div className="summary-stat">
                <span>Broj vojski</span>
                <strong>{simulation.armyCount ?? 0}</strong>
              </div>
            </div>
          </article>

          <section className="top-tables-grid">
            <TopStatesPanel
              title="Top 3 drzave po budzetu"
              valueLabel="Budzet"
              states={top.budget}
              valueFormatter={(state) => <span className="value-inline">{formatRoundedCurrency(state.startingBudgetEur)}</span>}
            />
            <TopStatesPanel
              title="Top 3 drzave po teritoriji"
              valueLabel={
                <span className="value-inline">
                  Teritorija (km<sup>2</sup>)
                </span>
              }
              states={top.territory}
              valueFormatter={(state) => (
                <span className="value-inline">
                  {state.territoryKm2.toLocaleString('sr-RS')} km<sup>2</sup>
                </span>
              )}
            />
            <TopStatesPanel
              title="Top 3 drzave po poenima"
              valueLabel="Skor"
              states={top.points}
              valueFormatter={(state) => <span className="value-inline">{state.points.toLocaleString('sr-RS')}</span>}
            />
            <TopStatesPanel
              title="Top 3 drzave po indeksu znanja"
              valueLabel="Indeks znanja"
              states={top.knowledge}
              valueFormatter={(state) => <span className="value-inline">{formatRoundedNumber(state.knowledgeIndex ?? 0)}</span>}
            />
          </section>
        </section>
      </div>
    </div>
  );
}

export default SimulationHomePage;
