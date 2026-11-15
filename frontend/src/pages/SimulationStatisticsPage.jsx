import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationStatistics } from '../api/simulationStatisticsApi';
import EconomyTabs from '../components/EconomyTabs';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import StatisticsArmiesPanel from '../components/StatisticsArmiesPanel';
import StatisticsSegmented from '../components/StatisticsSegmented';
import StatisticsStatesPanel from '../components/StatisticsStatesPanel';
import StatisticsOverviewPanel from '../components/statistics/StatisticsOverviewPanel';
import { PERIODS, applyPeriod } from '../utils/statisticsOverviewUi';
import { formatTurnLabel } from '../utils/statisticsUi';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';

const TABS = ['overview', 'states', 'armies'];

// Statistika (REQ-SW-121, REQ-SW-500): Pregled (rang lista i lideri), Drzave i Vojske kroz vrijeme, za izabrani period.
function SimulationStatisticsPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [periodKey, setPeriodKey] = useState('all');
  const activeTab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'overview';
  const openedStateId = Number(searchParams.get('state')) || null;
  const openedMetric = searchParams.get('metric');

  useEffect(() => {
    let isActive = true;
    fetchSimulationStatistics(simulationId)
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  const view = useMemo(() => (record ? applyPeriod(record, periodKey) : null), [record, periodKey]);
  // Puske se ne prikazuju u tabelama: vojnik je covjek sa puskom, pa se broje vojnici (REQ-SW-345).
  const tableCategories = (record?.categories ?? []).filter((category) => category.key !== 'small_arms');
  const openState = (stateId, metricKey) => setSearchParams({ tab: 'states', state: String(stateId), ...(metricKey ? { metric: metricKey } : {}) });

  if (error) {
    return (
      <section className="panel-card">
        <h1>Statistika nije dostupna</h1>
        <p className="form-message error">{error}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  if (!record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje statistike...</p></section>;
  }

  const lastTurn = record.turns.at(-1);
  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="statistics" />
      <div className="simulation-main-content city-page">
        <PageHero
          title="Statistika"
          crumbs={buildSimulationCrumbs(simulationId, record.simulation.name, 'statistics')}
          description={lastTurn
            ? `Stanje na kraju poteza ${lastTurn.turnNumber} (${formatTurnLabel(lastTurn)}), ${record.turns.length} zavrsenih poteza. Trenutni potez se prikazuje kada se zavrsi.`
            : 'Snimak se pravi na kraju svakog poteza.'}
        />
        {record.turns.length === 0 ? (
          <section className="panel-card">
            <p className="muted-text">Jos nema zavrsenih poteza. Statistika se pojavljuje posle prvog sledeceg poteza.</p>
          </section>
        ) : (
          <>
            <div className="stats-page-bar">
              <EconomyTabs
                tabs={[
                  { key: 'overview', label: 'Pregled' },
                  { key: 'states', label: 'Drzave', count: record.states.length },
                  { key: 'armies', label: 'Vojske', count: record.armies.length }
                ]}
                activeKey={activeTab}
                onChange={(key) => setSearchParams(key === 'overview' ? {} : { tab: key })}
              />
              <div className="stats-period">
                <span className="stats-control-label">Period</span>
                <StatisticsSegmented options={PERIODS} activeKey={periodKey} onChange={setPeriodKey} label="Period" />
              </div>
            </div>
            {activeTab === 'overview' ? <StatisticsOverviewPanel states={view.states} onOpenState={openState} /> : null}
            {activeTab === 'states' ? (
              <StatisticsStatesPanel
                key={`${openedStateId ?? 'all'}-${openedMetric ?? ''}`}
                turns={view.turns}
                states={view.states}
                categories={tableCategories}
                nationalities={record.nationalities}
                initialStateId={openedStateId}
                initialMetricKey={openedMetric}
              />
            ) : null}
            {activeTab === 'armies' ? <StatisticsArmiesPanel turns={view.turns} armies={view.armies} categories={tableCategories} /> : null}
          </>
        )}
      </div>
    </div>
  );
}

export default SimulationStatisticsPage;
