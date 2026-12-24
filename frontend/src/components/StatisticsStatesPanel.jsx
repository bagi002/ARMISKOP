import { useState } from 'react';
import { METRIC_GROUPS, metricsOfGroup } from '../utils/statisticsExtraMetrics';
import { STATE_METRICS, seriesValues } from '../utils/statisticsUi';
import { resolveStatisticsMetric } from '../utils/statisticsNavigationUi';
import { rivalIds, topIds } from '../utils/statisticsOverviewUi';
import { eventsOfStates } from '../utils/statisticsEventsUi';
import { NATIONALITY_MODES, WORLD_KEY } from '../utils/statisticsNationalityUi';
import {
  clearSavedStateIds, resolveSavedSelection, writeSavedStateIds
} from '../utils/statisticsStatesSelectionUi';
import { statisticsSummaryRow } from '../utils/statisticsDeskUi';
import { GamePanel } from './ui';
import StatisticsChartView from './StatisticsChartView';
import StatisticsMetricTabs from './StatisticsMetricTabs';
import StatisticsNationalityView from './StatisticsNationalityView';
import StatisticsSegmented from './StatisticsSegmented';
import StatisticsStateSelection from './StatisticsStateSelection';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const DEFAULT_COLOR = '#6b7a74';
const BREAKDOWNS = [
  { key: 'states', label: 'Po državama' },
  { key: 'nationality', label: 'Po nacionalnosti' }
];

const metricReader = (key) => (point) => point[key];

// Bez izbora igrača prikaz prati pokazatelj (REQ-SW-1459); država iz adrese ulazi samo u taj početni izbor.
function automaticIds(states, metricKey, stateId, owner) {
  const base = rivalIds(states, metricReader(metricKey), owner);
  return !base.includes(stateId) && states.some((state) => state.id === stateId) ? [stateId, ...base] : base;
}

// stateId/metric: država i pokazatelj iz adrese (REQ-SW-1080); izbor se vraća stranici, koja ga upisuje u adresu.
// simulationId: cuva izbor i imenovane konfiguracije (REQ-SW-714, REQ-SW-716). owner: { ownState, ownedIds } za početni izbor.
function StatisticsStatesPanel({
  simulationId, turns, states, nationalities, stateId = null, metric: requestedMetric = null,
  onMetricChange, desk = false, compareIds = null, onCompareChange, viewState, populationOptions,
  events, owner
}) {
  const metricKey = resolveStatisticsMetric(requestedMetric);
  const [localBreakdown, setLocalBreakdown] = useState('states');
  const [localScope, setLocalScope] = useState(WORLD_KEY);
  const [localShareMode, setLocalShareMode] = useState('count');
  // null: igrač još nije birao države.
  const [chosenIds, setChosenIds] = useState(() => resolveSavedSelection(states, simulationId));
  const selectedIds = compareIds ?? chosenIds ?? automaticIds(states, metricKey, stateId, owner);
  const breakdown = populationOptions ? (populationOptions.params.get('breakdown') === 'nationality' ? 'nationality' : 'states') : localBreakdown;
  const requestedScope = populationOptions?.params.get('scope');
  const scope = populationOptions ? (states.some((state) => String(state.id) === requestedScope) ? requestedScope : WORLD_KEY) : localScope;
  const shareMode = populationOptions ? (populationOptions.params.get('share') === 'share' ? 'share' : 'count') : localShareMode;
  const setPopulationOption = (key, value, fallback, setLocal) =>
    populationOptions ? populationOptions.setChoice(key, value, fallback) : setLocal(value);
  const metric = STATE_METRICS.find((item) => item.key === metricKey);
  const [groupKey, setGroupKey] = useState('all');
  const groupMetrics = metricsOfGroup(STATE_METRICS, groupKey);
  const changeGroup = (key) => {
    setGroupKey(key);
    const visible = metricsOfGroup(STATE_METRICS, key);
    if (!visible.some((item) => item.key === metricKey)) onMetricChange(visible[0].key);
  };
  const changeSelection = (ids) => {
    setChosenIds(ids);
    writeSavedStateIds(simulationId, ids);
    if (desk) onCompareChange(ids);
  };
  const forgetSavedSelection = () => {
    clearSavedStateIds(simulationId);
    setChosenIds(null);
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

  return (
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
            onChange={changeSelection} presets={presets} hasSavedSelection={Boolean(chosenIds?.length)} onForget={forgetSavedSelection} />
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
            events={eventsOfStates(events, selectedIds)}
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
  );
}

export default StatisticsStatesPanel;
