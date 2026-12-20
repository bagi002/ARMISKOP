import { useEffect, useRef, useState } from 'react';
import { METRIC_GROUPS, metricsOfGroup } from '../utils/statisticsExtraMetrics';
import { STATE_METRICS, seriesValues } from '../utils/statisticsUi';
import { resolveFocusedStateId, resolveStatisticsMetric } from '../utils/statisticsNavigationUi';
import { topIds } from '../utils/statisticsOverviewUi';
import { NATIONALITY_MODES, WORLD_KEY } from '../utils/statisticsNationalityUi';
import {
  clearSavedStateIds, resolveSavedSelection, writeSavedStateIds
} from '../utils/statisticsStatesSelectionUi';
import { statisticsSummaryRow } from '../utils/statisticsDeskUi';
import { GamePanel } from './ui';
import StatisticsCategoryChart from './StatisticsCategoryChart';
import StatisticsChartView from './StatisticsChartView';
import StatisticsMetricTabs from './StatisticsMetricTabs';
import StatisticsNationalityView from './StatisticsNationalityView';
import StatisticsSegmented from './StatisticsSegmented';
import StatisticsStateSelection from './StatisticsStateSelection';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const DEFAULT_SELECTION = 8;
const DEFAULT_COLOR = '#6b7a74';
const BREAKDOWNS = [
  { key: 'states', label: 'Po državama' },
  { key: 'nationality', label: 'Po nacionalnosti' }
];

const metricReader = (key) => (point) => point[key];

// Država iz adrese ulazi u sačuvan izbor samo kada je otvorena iz Pregleda; osvježavanje i link ga ne mijenjaju.
function initialSelectedIds(states, metricKey, simulationId, stateId, isOpenedFromOverview) {
  const saved = resolveSavedSelection(states, simulationId);
  const base = saved ?? topIds(states, metricReader(metricKey), DEFAULT_SELECTION);
  const isAdded = (isOpenedFromOverview || !saved) && !base.includes(stateId) && states.some((state) => state.id === stateId);
  return isAdded ? [stateId, ...base] : base;
}

// stateId/metric: država i pokazatelj iz adrese (REQ-SW-1080); izbor se vraća stranici, koja ga upisuje u adresu.
// simulationId: cuva izbor i imenovane konfiguracije (REQ-SW-714, REQ-SW-716).
function StatisticsStatesPanel({
  simulationId, turns, states, categories, nationalities, stateId = null, metric: requestedMetric = null,
  isOpenedFromOverview = false, onMetricChange, onStateChange, desk = false, compareIds = null, onCompareChange, viewState, populationOptions
}) {
  const metricKey = resolveStatisticsMetric(requestedMetric);
  const focusedId = resolveFocusedStateId(states, stateId);
  const [localBreakdown, setLocalBreakdown] = useState('states');
  const [localScope, setLocalScope] = useState(WORLD_KEY);
  const [localShareMode, setLocalShareMode] = useState('count');
  const [localSelection, setLocalSelection] = useState(() => initialSelectedIds(states, metricKey, simulationId, stateId, isOpenedFromOverview));
  const [hasSavedSelection, setHasSavedSelection] = useState(() => Boolean(resolveSavedSelection(states, simulationId)));
  const selectedIds = compareIds ?? localSelection;
  const breakdown = populationOptions ? (populationOptions.params.get('breakdown') === 'nationality' ? 'nationality' : 'states') : localBreakdown;
  const requestedScope = populationOptions?.params.get('scope');
  const scope = populationOptions ? (states.some((state) => String(state.id) === requestedScope) ? requestedScope : WORLD_KEY) : localScope;
  const shareMode = populationOptions ? (populationOptions.params.get('share') === 'share' ? 'share' : 'count') : localShareMode;
  const setPopulationOption = (key, value, fallback, setLocal) =>
    populationOptions ? populationOptions.setChoice(key, value, fallback) : setLocal(value);
  const skipPersist = useRef(false);
  const metric = STATE_METRICS.find((item) => item.key === metricKey);
  const [groupKey, setGroupKey] = useState('all');
  const groupMetrics = metricsOfGroup(STATE_METRICS, groupKey);
  useEffect(() => {
    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }
    if (compareIds !== null) return;
    writeSavedStateIds(simulationId, selectedIds);
    setHasSavedSelection(selectedIds.length > 0 && Boolean(resolveSavedSelection(states, simulationId)));
  }, [simulationId, selectedIds, states, compareIds]);
  const changeGroup = (key) => {
    setGroupKey(key);
    const visible = metricsOfGroup(STATE_METRICS, key);
    if (!visible.some((item) => item.key === metricKey)) onMetricChange(visible[0].key);
  };
  const changeSelection = (ids) => {
    setLocalSelection(ids);
    if (!desk) return;
    writeSavedStateIds(simulationId, ids);
    setHasSavedSelection(Boolean(resolveSavedSelection(states, simulationId)));
    onCompareChange(ids);
  };
  const forgetSavedSelection = () => {
    skipPersist.current = true;
    clearSavedStateIds(simulationId);
    setHasSavedSelection(false);
    setLocalSelection(topIds(states, metricReader(metricKey), DEFAULT_SELECTION));
    if (desk) onCompareChange(null);
  };
  const isPopulation = metricKey === 'population';
  const byNationality = isPopulation && breakdown === 'nationality';
  const selected = states.filter((state) => selectedIds.includes(state.id));
  const readValue = metricReader(metricKey);
  const lines = selected.map((state) => ({
    key: state.id, label: state.name, color: state.color ?? DEFAULT_COLOR,
    hasSnapshots: state.series.length > 0, values: seriesValues(state.series, readValue)
  }));
  const presets = [{ key: 'top5', label: 'Top 5', ids: topIds(states, readValue, 5) }];
  const focused = states.find((state) => state.id === focusedId) ?? null;

  return (
    <>
      <GamePanel className="economy-card stats-card stats-workspace" title={desk ? undefined : 'Države kroz vrijeme'} aria-label={desk ? 'Države kroz vrijeme' : undefined}>
        {desk ? (
          <label className="stats-select ks-statistics-question">
            <span className="stats-control-label">Pokazatelj</span>
            <select value={metricKey} onChange={(event) => onMetricChange(event.target.value)}>
              {METRIC_GROUPS.filter((group) => group.key !== 'all').map((group) => (
                <optgroup key={group.key} label={group.label}>
                  {metricsOfGroup(STATE_METRICS, group.key).map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        ) : (
          <header className="stats-workspace-head">
            <StatisticsSegmented options={METRIC_GROUPS} activeKey={groupKey} onChange={changeGroup} label="Grupa pokazatelja" />
            <StatisticsMetricTabs metrics={groupMetrics} activeKey={metricKey} onChange={onMetricChange} />
            {metric.note ? <p className="so-note stats-metric-note">{metric.note}</p> : null}
          </header>
        )}
        <div className="stats-controls">
          {isPopulation ? <StatisticsSegmented options={BREAKDOWNS} activeKey={breakdown} onChange={(key) => setPopulationOption('breakdown', key, 'states', setLocalBreakdown)} label="Raspodjela stanovništva" /> : null}
          {byNationality ? (
            <>
              <label className="stats-select">
                <span className="stats-control-label">Za</span>
                <select value={scope} onChange={(event) => setPopulationOption('scope', event.target.value, WORLD_KEY, setLocalScope)}>
                  <option value={WORLD_KEY}>Cijeli svijet</option>
                  {states.map((state) => (
                    <option key={state.id} value={String(state.id)}>{state.name}{state.isConfederation ? ' (konfederacija)' : ''}</option>
                  ))}
                </select>
              </label>
              <StatisticsSegmented options={NATIONALITY_MODES} activeKey={shareMode} onChange={(key) => setPopulationOption('share', key, 'count', setLocalShareMode)} label="Broj ili udio" />
            </>
          ) : (
            <StatisticsStateSelection desk={desk} simulationId={simulationId} states={states} selectedIds={selectedIds}
              onChange={changeSelection} presets={presets} hasSavedSelection={hasSavedSelection} onForget={forgetSavedSelection} />
          )}
        </div>
        {byNationality ? (
          <StatisticsNationalityView desk={desk} viewState={viewState} turns={turns} states={states} nationalities={nationalities} scope={scope} modeKey={shareMode} />
        ) : (
          <>
            <StatisticsChartView
              turns={turns}
              desk={desk}
              viewState={viewState}
              lines={lines}
              formatValue={metric.format}
              unit={metric.unit}
              label={metric.label}
              emptyText="Izaberi bar jednu državu."
            />
            {selected.length > 0 ? (
              <div className="stats-insights">
                <StatisticsSummaryTable
                  nameLabel="Država"
                  format={metric.format}
                  rows={selected.map((state, index) => statisticsSummaryRow(state.series, lines[index], readValue, desk))}
                />
              </div>
            ) : null}
          </>
        )}
        {desk && metric.note ? <p className="so-note stats-metric-note">{metric.note}</p> : null}
      </GamePanel>
      <GamePanel className="economy-card stats-card" title="Vojska države po kategorijama">
        <header className="stats-workspace-head is-row">
          <label className="stats-select">
            <span className="stats-control-label">Država</span>
            <select value={focusedId ?? ''} onChange={(event) => onStateChange(Number(event.target.value))}>
              {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
            </select>
          </label>
        </header>
        <StatisticsCategoryChart desk={desk} turns={turns} series={focused?.series} subject={focused?.name} categories={categories} emptyText="Država nema snimaka." />
      </GamePanel>
    </>
  );
}

export default StatisticsStatesPanel;
