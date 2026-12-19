import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationStatistics } from '../api/simulationStatisticsApi';
import StatisticsArmiesPanel from '../components/StatisticsArmiesPanel';
import StatisticsSegmented from '../components/StatisticsSegmented';
import StatisticsStatesPanel from '../components/StatisticsStatesPanel';
import StatisticsMilitarySpendingPanel from '../components/statistics/StatisticsMilitarySpendingPanel';
import StatisticsOverviewPanel from '../components/statistics/StatisticsOverviewPanel';
import { EmptyState, ErrorState, LoadingState, GameButton, GameTabPanels, GameTabs, SectionHeader } from '../components/ui';
import { PERIODS, applyPeriod } from '../utils/statisticsOverviewUi';
import {
  resolveStatisticsPeriod, resolveStatisticsTab, statisticsFocusSearch, statisticsMetricSearch, statisticsPeriodSearch, statisticsStateSearch,
  statisticsTabSearch
} from '../utils/statisticsNavigationUi';
import { formatTurnLabel } from '../utils/statisticsUi';

// Statistika (REQ-SW-121, REQ-SW-500, REQ-SW-1080, REQ-SW-1282): Pregled, Države, Vojske i Izdvajanja u Atlasu;
// kartica, period, država i pokazatelj su u adresi, pa direktna ruta i povratak otvaraju isti prikaz.
function SimulationStatisticsPage() {
  const { simulationId } = useParams();
  const groupId = useId();
  const contentRef = useRef(null);
  // Važi samo za prvo iscrtavanje kartice Države otvorene klikom u Pregledu: fokus i dodavanje države na grafikon.
  const isOpenedFromOverview = useRef(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const activeTab = resolveStatisticsTab(searchParams.get('tab'));
  const periodKey = resolveStatisticsPeriod(searchParams.get('period'));
  const openedStateId = Number(searchParams.get('state')) || null;
  const openedMetric = searchParams.get('metric');

  useEffect(() => {
    let isActive = true;
    setError('');
    fetchSimulationStatistics(simulationId)
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId, attempt]);

  useEffect(() => {
    if (isOpenedFromOverview.current) contentRef.current?.querySelector('[role="tabpanel"]:not([hidden])')?.focus();
    isOpenedFromOverview.current = false;
  }, [activeTab, openedStateId, openedMetric]);

  const view = useMemo(() => (record ? applyPeriod(record, periodKey) : null), [record, periodKey]);
  // Puske se ne prikazuju u tabelama: vojnik je covjek sa puskom, pa se broje vojnici (REQ-SW-345).
  const tableCategories = (record?.categories ?? []).filter((category) => category.key !== 'small_arms');
  const openState = (stateId, metricKey) => {
    isOpenedFromOverview.current = true;
    setSearchParams((current) => statisticsStateSearch(current, stateId, metricKey));
  };

  if (error && !record) {
    return (
      <ErrorState title="Statistika nije učitana" message={error} onRetry={() => setAttempt((current) => current + 1)}
        action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
    );
  }
  if (!record) return <LoadingState message="Učitavanje statistike…" />;

  const lastTurn = record.turns.at(-1);
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'states', label: 'Države', badge: record.states.length },
    { key: 'armies', label: 'Vojske', badge: record.armies.length },
    { key: 'military', label: 'Izdvajanja' }
  ];
  const showPeriod = activeTab !== 'military';
  return (
    <div className="dossier-page stats-page" data-tour="page-statistics">
      <SectionHeader
        as="h1"
        eyebrow={record.simulation.name}
        title="Statistika"
        description={lastTurn
          ? `Stanje na kraju poteza ${lastTurn.turnNumber} (${formatTurnLabel(lastTurn)}), ${record.turns.length} završenih poteza. Trenutni potez se prikazuje kada se obračuna. Izdvajanja za vojsku i udio BDP-a su na kartici Izdvajanja.`
          : 'Snimak se pravi na kraju svakog poteza.'}
      />
      {record.turns.length === 0 ? (
        <EmptyState title="Još nema završenih poteza" message="Statistika se pojavljuje poslije prvog obračunatog poteza."
          action={<GameButton to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
      ) : (
        <>
          <div className="dossier-tabs stats-page-bar">
            <GameTabs
              label="Statistika"
              groupId={groupId}
              tabs={tabs}
              activeKey={activeTab}
              onChange={(key) => setSearchParams((current) => statisticsTabSearch(current, key))}
            />
            {showPeriod ? (
              <div className="stats-period">
                <span className="stats-control-label" aria-hidden="true">Period</span>
                <StatisticsSegmented options={PERIODS} activeKey={periodKey} label="Period"
                  onChange={(key) => setSearchParams((current) => statisticsPeriodSearch(current, key), { replace: true })} />
              </div>
            ) : null}
          </div>
          <div className="stats-content" ref={contentRef}>
            <GameTabPanels tabs={tabs} groupId={groupId} activeKey={activeTab} className="stats-tab-panel">
              {activeTab === 'overview' ? <StatisticsOverviewPanel states={view.states} militarySpending={record.militarySpending} onOpenState={openState} /> : null}
              {activeTab === 'states' ? (
                <StatisticsStatesPanel
                  key={simulationId}
                  simulationId={simulationId}
                  turns={view.turns}
                  states={view.states}
                  categories={tableCategories}
                  nationalities={record.nationalities}
                  stateId={openedStateId}
                  metric={openedMetric}
                  isOpenedFromOverview={isOpenedFromOverview.current}
                  onMetricChange={(key) => setSearchParams((current) => statisticsMetricSearch(current, key), { replace: true })}
                  onStateChange={(id) => setSearchParams((current) => statisticsFocusSearch(current, id), { replace: true })}
                />
              ) : null}
              {activeTab === 'armies' ? <StatisticsArmiesPanel turns={view.turns} armies={view.armies} categories={tableCategories} /> : null}
              {activeTab === 'military' ? <StatisticsMilitarySpendingPanel spending={record.militarySpending} /> : null}
            </GameTabPanels>
          </div>
        </>
      )}
    </div>
  );
}

export default SimulationStatisticsPage;
