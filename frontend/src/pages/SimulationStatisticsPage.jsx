import { useEffect, useId, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from '../hooks/useScreenRecord';
import StatisticsArmiesPanel from '../components/StatisticsArmiesPanel';
import StatisticsSegmented from '../components/StatisticsSegmented';
import StatisticsStatesPanel from '../components/StatisticsStatesPanel';
import StatisticsCategoriesPanel from '../components/statistics/StatisticsCategoriesPanel';
import { EmptyState, ErrorState, LoadingState, GameButton, GameTabPanels, GameTabs, SectionHeader } from '../components/ui';
import { PERIODS, applyPeriod } from '../utils/statisticsOverviewUi';
import {
  isLegacyMilitarySearch, legacyMilitarySearch, resolveRequestedMetric, resolveStatisticsPeriod, resolveStatisticsTab, statisticsFocusSearch,
  statisticsMetricSearch, statisticsPeriodSearch, statisticsTabSearch
} from '../utils/statisticsNavigationUi';
import { ModuleBar, StyleScope } from '../components/komanda';
import { useMultiplayer } from '../context/MultiplayerContext';
import useUiModule from '../hooks/useUiModule';
import { readActiveState, resolveActiveState } from '../utils/activeStateUi';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import {
  carryStatisticsComparison, describeStatisticsPeriod, readStatisticsComparison, statisticsComparisonSearch, statisticsSearchValue
} from '../utils/statisticsDeskUi';
import { resolveChartView } from '../utils/statisticsChartUi';
import { formatTurnLabel } from '../utils/statisticsUi';

// Statistika (REQ-SW-121, REQ-SW-1080, REQ-SW-1294, REQ-SW-1314, REQ-SW-1318): Države, Vojska po kategorijama i Vojske;
// izdvajanja za vojsku su pokazatelji grupe Vojska. Kartica, period, država i pokazatelj su u adresi, pa direktna ruta i povratak otvaraju isti prikaz.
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
  const [searchParams, setSearchParams] = useSearchParams();
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.statistics(simulationId));
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const activeTab = resolveStatisticsTab(searchParams.get('tab'));
  const periodKey = resolveStatisticsPeriod(searchParams.get('period'));
  const openedStateId = Number(searchParams.get('state')) || null;
  const openedMetric = resolveRequestedMetric(searchParams);

  useEffect(() => {
    let isActive = true;
    setError('');
    loadRecord()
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

  const { ownedStates } = useMultiplayer();
  const owner = {
    ownState: resolveActiveState({ pathname: '', storedId: readActiveState(simulationId), ownedStates }),
    ownedIds: (ownedStates ?? []).map((state) => state.id)
  };
  const view = useMemo(() => (record ? applyPeriod(record, periodKey) : null), [record, periodKey]);
  // Puske se ne prikazuju u tabelama: vojnik je covjek sa puskom, pa se broje vojnici (REQ-SW-345).
  const tableCategories = (record?.categories ?? []).filter((category) => category.key !== 'small_arms');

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
    { key: 'states', label: 'Države', badge: record.states.length },
    { key: 'categories', label: 'Vojska po kategorijama' },
    { key: 'armies', label: 'Vojske', badge: record.armies.length }
  ];
  const navigation = <GameTabs label="Statistika" groupId={groupId} tabs={tabs} activeKey={activeTab}
    onChange={(key) => setSearchParams((current) => carryStatisticsComparison(current, statisticsTabSearch(current, key)))} />;
  return (
    <div className={`dossier-page stats-page${desk ? ' ks-statistics-page' : ''}`} data-tour="page-statistics">
      {desk ? (
        <ModuleBar title="Statistika" note={describeStatisticsPeriod(view.turns)} tabs={lastTurn ? navigation : null}>
          {lastTurn ? periodControl : null}
        </ModuleBar>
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
          {desk ? null : <div className="dossier-tabs stats-page-bar">{navigation}{periodControl}</div>}
          <div className="stats-content">
            <GameTabPanels tabs={tabs} groupId={groupId} activeKey={activeTab} className="stats-tab-panel">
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
                  events={record.events}
                  owner={owner}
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
