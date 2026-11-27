import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationStatistics } from '../api/simulationStatisticsApi';
import StatisticsArmiesPanel from '../components/StatisticsArmiesPanel';
import StatisticsSegmented from '../components/StatisticsSegmented';
import StatisticsStatesPanel from '../components/StatisticsStatesPanel';
import StatisticsOverviewPanel from '../components/statistics/StatisticsOverviewPanel';
import { EmptyState, LoadingState, GameButton, GameTabs, SectionHeader } from '../components/ui';
import { PERIODS, applyPeriod } from '../utils/statisticsOverviewUi';
import { formatTurnLabel } from '../utils/statisticsUi';

const TABS = ['overview', 'states', 'armies'];

// Statistika (REQ-SW-121, REQ-SW-500, REQ-SW-591 u stilu igre): Pregled (rang lista i lideri), Drzave i Vojske kroz vrijeme, za izabrani period.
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
      <EmptyState title="Statistika nije dostupna" message={error}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }
  if (!record) return <LoadingState message="Ucitavanje statistike..." />;

  const lastTurn = record.turns.at(-1);
  return (
    <div className="dossier-page stats-page" data-tour="page-statistics">
      <SectionHeader
        as="h1"
        eyebrow={`${record.simulation.name} · Statistika`}
        title="Statistika"
        description={lastTurn
          ? `Stanje na kraju poteza ${lastTurn.turnNumber} (${formatTurnLabel(lastTurn)}), ${record.turns.length} zavrsenih poteza. Trenutni potez se prikazuje kada se zavrsi.`
          : 'Snimak se pravi na kraju svakog poteza.'}
      />
      {record.turns.length === 0 ? (
        <EmptyState title="Jos nema zavrsenih poteza" message="Statistika se pojavljuje posle prvog sledeceg poteza." />
      ) : (
        <>
          <div className="dossier-tabs stats-page-bar">
            <GameTabs
              label="Statistika"
              tabs={[
                { key: 'overview', label: 'Pregled' },
                { key: 'states', label: 'Drzave', badge: record.states.length },
                { key: 'armies', label: 'Vojske', badge: record.armies.length }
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
              key={`${simulationId}-${openedStateId ?? 'all'}-${openedMetric ?? ''}`}
              simulationId={simulationId}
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
  );
}

export default SimulationStatisticsPage;
