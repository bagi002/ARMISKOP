import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import TopStatesPanel from '../components/TopStatesPanel';
import BattleRoundApprovalModal from '../components/BattleRoundApprovalModal';
import { fetchSimulationById } from '../api/simulationsApi';
import useNextTurnApproval from '../hooks/useNextTurnApproval';
import { resolveCurrentMonthName, resolveCurrentYear } from '../utils/simulationDate';
import { formatRoundedCurrency } from '../utils/displayNumber';

function SimulationHomePage() {
  const { simulationId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const handleTurnAdvanced = useCallback((updatedSimulation) => setSimulation(updatedSimulation), []);
  const nextTurn = useNextTurnApproval(simulationId, handleTurnAdvanced);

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

  const sortedByBudget = useMemo(() => {
    if (!simulation?.states) {
      return [];
    }

    return [...simulation.states]
      .sort((left, right) => right.startingBudgetEur - left.startingBudgetEur)
      .slice(0, 3);
  }, [simulation]);

  const sortedByTerritory = useMemo(() => {
    if (!simulation?.states) {
      return [];
    }

    return [...simulation.states].sort((left, right) => right.territoryKm2 - left.territoryKm2).slice(0, 3);
  }, [simulation]);

  const sortedByPoints = useMemo(() => {
    if (!simulation?.states) {
      return [];
    }

    return [...simulation.states].sort((left, right) => right.points - left.points).slice(0, 3);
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
          titleAction={
            <button
              type="button"
              className="button primary next-turn-button"
              onClick={nextTurn.startNextTurn}
              disabled={nextTurn.isAdvancing}
            >
              {nextTurn.isAdvancing ? 'Obrada poteza...' : 'Sledeci potez'}
            </button>
          }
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
              states={sortedByBudget}
              valueFormatter={(state) => <span className="value-inline">{formatRoundedCurrency(state.startingBudgetEur)}</span>}
            />
            <TopStatesPanel
              title="Top 3 drzave po teritoriji"
              valueLabel={
                <span className="value-inline">
                  Teritorija (km<sup>2</sup>)
                </span>
              }
              states={sortedByTerritory}
              valueFormatter={(state) => (
                <span className="value-inline">
                  {state.territoryKm2.toLocaleString('sr-RS')} km<sup>2</sup>
                </span>
              )}
            />
            <TopStatesPanel
              title="Top 3 drzave po poenima"
              valueLabel="Skor"
              states={sortedByPoints}
              valueFormatter={(state) => <span className="value-inline">{state.points.toLocaleString('sr-RS')}</span>}
            />
          </section>
        </section>
      </div>
    </div>
  );
}

export default SimulationHomePage;
