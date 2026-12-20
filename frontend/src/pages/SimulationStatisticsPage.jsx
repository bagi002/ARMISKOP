import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationStatistics } from '../api/simulationStatisticsApi';
import StatisticsArmiesPanel from '../components/StatisticsArmiesPanel';
import StatisticsSegmented from '../components/StatisticsSegmented';
import StatisticsStatesPanel from '../components/StatisticsStatesPanel';
import StatisticsCategoriesPanel from '../components/statistics/StatisticsCategoriesPanel';
import StatisticsOverviewPanel from '../components/statistics/StatisticsOverviewPanel';
import { EmptyState, ErrorState, LoadingState, GameButton, GameTabPanels, GameTabs, SectionHeader } from '../components/ui';
import { PERIODS, applyPeriod } from '../utils/statisticsOverviewUi';
import {
  isLegacyMilitarySearch, legacyMilitarySearch, resolveRequestedMetric, resolveStatisticsPeriod, resolveStatisticsTab, statisticsFocusSearch,
  statisticsMetricSearch, statisticsPeriodSearch, statisticsStateSearch, statisticsTabSearch
} from '../utils/statisticsNavigationUi';
import { StyleScope } from '../components/komanda';
import useUiModule from '../hooks/useUiModule';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import {
  carryStatisticsComparison, describeStatisticsPeriod, readStatisticsComparison, statisticsComparisonSearch, statisticsSearchValue
} from '../utils/statisticsDeskUi';
import { resolveChartView } from '../utils/statisticsChartUi';
import { formatTurnLabel } from '../utils/statisticsUi';

// Statistika (REQ-SW-121, REQ-SW-500, REQ-SW-1080, REQ-SW-1294, REQ-SW-1314): Pregled, Države, Vojska po kategorijama
// i Vojske; izdvajanja za vojsku su pokazatelji grupe Vojska. Kartica, period, država i pokazatelj su u adresi, pa direktna ruta i povratak otvaraju isti prikaz.
function SimulationStatisticsPage() {
  const { simulationId } = useParams();
  const desk = useUiModule('statistics');
  usePublishDeskShell(desk);
  return <StyleScope active={desk} className={desk ? 'ks-statistics-screen' : ''}>
    <StatisticsWorkspace key={simulationId} simulationId={simulationId} desk={desk} />
  </StyleScope>;
}

function StatisticsWorkspace({ simulationId, desk }) {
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
  const openedMetric = resolveRequestedMetric(searchParams);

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
    if (!isLegacyMilitarySearch(searchParams)) return;
    setSearchParams((current) => carryStatisticsComparison(current, legacyMilitarySearch(current)), { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (isOpenedFromOverview.current) contentRef.current?.querySelector('[role="tabpanel"]:not([hidden])')?.focus();
    isOpenedFromOverview.current = false;
  }, [activeTab, openedStateId, openedMetric]);

  const view = useMemo(() => (record ? applyPeriod(record, periodKey) : null), [record, periodKey]);
  // Puske se ne prikazuju u tabelama: vojnik je covjek sa puskom, pa se broje vojnici (REQ-SW-345).
  const tableCategories = (record?.categories ?? []).filter((category) => category.key !== 'small_arms');
  const openState = (stateId, metricKey) => {
    isOpenedFromOverview.current = true;
    setSearchParams((current) => {
      const next = carryStatisticsComparison(current, statisticsStateSearch(current, stateId, metricKey));
      const compare = readStatisticsComparison(current, record.states);
      return desk && compare && !compare.includes(stateId) ? statisticsComparisonSearch(next, [stateId, ...compare]) : next;
    });
  };

  if (error && !record) {
    return (
      <ErrorState title="Statistika nije učitana" message={error} onRetry={() => setAttempt((current) => current + 1)}
        action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
    );
  }
  if (!record) return <LoadingState message="Učitavanje statistike…" />;

  const lastTurn = record.turns.at(-1);
  const setChoice = (key, value, defaultValue) =>
    setSearchParams((current) => statisticsSearchValue(current, key, value, defaultValue), { replace: true });
  const viewState = desk ? {
    value: resolveChartView(searchParams.get('view')),
    onChange: (key) => setChoice('view', key, 'chart')
  } : undefined;
  const populationOptions = desk ? { params: searchParams, setChoice } : undefined;
  const periodControl = (
    <div className="stats-period">
      <span className="stats-control-label" aria-hidden="true">Period</span>
      <StatisticsSegmented options={PERIODS} activeKey={periodKey} label="Period"
        onChange={(key) => setSearchParams((current) => statisticsPeriodSearch(current, key), { replace: true })} />
    </div>
  );
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'states', label: 'Države', badge: record.states.length },
    { key: 'categories', label: 'Vojska po kategorijama' },
    { key: 'armies', label: 'Vojske', badge: record.armies.length }
  ];
  return (
    <div className={`dossier-page stats-page${desk ? ' ks-statistics-page' : ''}`} data-tour="page-statistics">
      {desk ? (
        <header className="ks-plate ks-statistics-head">
          <div><h1>Statistika</h1><p>{describeStatisticsPeriod(view.turns)}</p></div>
          {lastTurn ? periodControl : null}
        </header>
      ) : <SectionHeader
        as="h1"
        eyebrow={record.simulation.name}
        title="Statistika"
        description={lastTurn
          ? `Stanje na kraju poteza ${lastTurn.turnNumber} (${formatTurnLabel(lastTurn)}), ${record.turns.length} završenih poteza. Trenutni potez se prikazuje kada se obračuna. Izdvajanja za vojsku (12 mjeseci i % BDP-a) su u grupi Vojska.`
          : 'Snimak se pravi na kraju svakog poteza.'}
      />}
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
              onChange={(key) => setSearchParams((current) => carryStatisticsComparison(current, statisticsTabSearch(current, key)))}
            />
{!desk ? periodControl : null}
          </div>
          <div className="stats-content" ref={contentRef}>
            <GameTabPanels tabs={tabs} groupId={groupId} activeKey={activeTab} className="stats-tab-panel">
              {activeTab === 'overview' ? <StatisticsOverviewPanel states={view.states} onOpenState={openState} /> : null}
              {activeTab === 'states' ? (
                <StatisticsStatesPanel
                  key={simulationId}
                  desk={desk}
                  viewState={viewState}
                  populationOptions={populationOptions}
                  compareIds={desk ? readStatisticsComparison(searchParams, record.states) : null}
                  onCompareChange={(ids) => setSearchParams((current) => statisticsComparisonSearch(current, ids), { replace: true })}
                  simulationId={simulationId}
                  turns={view.turns}
                  states={view.states}
                  nationalities={record.nationalities}
                  stateId={openedStateId}
                  metric={openedMetric}
                  isOpenedFromOverview={isOpenedFromOverview.current}
                  onMetricChange={(key) => setSearchParams((current) => statisticsMetricSearch(current, key), { replace: true })}
                />
              ) : null}
              {activeTab === 'categories' ? (
                <StatisticsCategoriesPanel desk={desk} turns={view.turns} states={view.states} categories={tableCategories}
                  stateId={openedStateId}
                  onStateChange={(id) => setSearchParams((current) => statisticsFocusSearch(current, id), { replace: true })} />
              ) : null}
              {activeTab === 'armies' ? <StatisticsArmiesPanel desk={desk} viewState={viewState}
                compareIds={desk ? readStatisticsComparison(searchParams, record.armies, 'armies') : null}
                onCompareChange={(ids) => setSearchParams((current) => statisticsComparisonSearch(current, ids, 'armies'), { replace: true })}
                turns={view.turns} armies={view.armies} categories={tableCategories} /> : null}
            </GameTabPanels>
          </div>
        </>
      )}
    </div>
  );
}

export default SimulationStatisticsPage;
