import { useEffect, useRef, useState } from 'react';
import { METRIC_GROUPS, metricsOfGroup } from '../utils/statisticsExtraMetrics';
import { STATE_METRICS, seriesValues, summarizeValues } from '../utils/statisticsUi';
import { topIds } from '../utils/statisticsOverviewUi';
import { NATIONALITY_MODES, WORLD_KEY } from '../utils/statisticsNationalityUi';
import {
  clearSavedStateIds, resolveSavedSelection, writeSavedStateIds
} from '../utils/statisticsStatesSelectionUi';
import { GameButton, GamePanel } from './ui';
import StatisticsCategoryChart from './StatisticsCategoryChart';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsMetricTabs from './StatisticsMetricTabs';
import StatisticsNationalityView from './StatisticsNationalityView';
import StatisticsSegmented from './StatisticsSegmented';
import StatisticsSeriesPicker from './StatisticsSeriesPicker';
import StatisticsStatesPresets from './StatisticsStatesPresets';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const DEFAULT_SELECTION = 8;
const DEFAULT_COLOR = '#6b7a74';
const BREAKDOWNS = [
  { key: 'states', label: 'Po drzavama' },
  { key: 'nationality', label: 'Po nacionalnosti' }
];

const metricReader = (key) => (point) => point[key];

function initialSelectedIds(states, metricKey, simulationId, initialStateId) {
  const saved = resolveSavedSelection(states, simulationId);
  const top = topIds(states, metricReader(metricKey), DEFAULT_SELECTION);
  const base = saved ?? top;
  if (initialStateId && !base.includes(initialStateId)) {
    return [initialStateId, ...base];
  }
  return base;
}

// initialStateId/initialMetricKey: drzava i pokazatelj otvoreni iz Pregleda (REQ-SW-500, REQ-SW-631).
// simulationId: cuva izbor i imenovane konfiguracije (REQ-SW-714, REQ-SW-716).
function StatisticsStatesPanel({
  simulationId, turns, states, categories, nationalities, initialStateId = null, initialMetricKey = null
}) {
  const [metricKey, setMetricKey] = useState(() => (STATE_METRICS.some((item) => item.key === initialMetricKey) ? initialMetricKey : 'armyPoints'));
  const [breakdown, setBreakdown] = useState('states');
  const [scope, setScope] = useState(WORLD_KEY);
  const [shareMode, setShareMode] = useState('count');
  const [selectedIds, setSelectedIds] = useState(() => initialSelectedIds(states, metricKey, simulationId, initialStateId));
  const [focusedId, setFocusedId] = useState(() => initialStateId ?? topIds(states, metricReader('armyPoints'), 1)[0] ?? states[0]?.id ?? null);
  const [hasSavedSelection, setHasSavedSelection] = useState(() => Boolean(resolveSavedSelection(states, simulationId)));
  const skipPersist = useRef(false);
  const metric = STATE_METRICS.find((item) => item.key === metricKey);
  const [groupKey, setGroupKey] = useState('all');
  const groupMetrics = metricsOfGroup(STATE_METRICS, groupKey);
  useEffect(() => {
    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }
    writeSavedStateIds(simulationId, selectedIds);
    setHasSavedSelection(selectedIds.length > 0 && Boolean(resolveSavedSelection(states, simulationId)));
  }, [simulationId, selectedIds, states]);
  const changeGroup = (key) => {
    setGroupKey(key);
    const visible = metricsOfGroup(STATE_METRICS, key);
    if (!visible.some((item) => item.key === metricKey)) setMetricKey(visible[0].key);
  };
  const forgetSavedSelection = () => {
    skipPersist.current = true;
    clearSavedStateIds(simulationId);
    setHasSavedSelection(false);
    setSelectedIds(topIds(states, metricReader(metricKey), DEFAULT_SELECTION));
  };
  const isPopulation = metricKey === 'population';
  const byNationality = isPopulation && breakdown === 'nationality';
  const selected = states.filter((state) => selectedIds.includes(state.id));
  const readValue = metricReader(metricKey);
  const presets = [{ key: 'top5', label: 'Top 5', ids: topIds(states, readValue, 5) }];
  const focused = states.find((state) => state.id === Number(focusedId)) ?? null;

  return (
    <>
      <GamePanel chamfered={false} className="economy-card stats-card stats-workspace" title="Drzave kroz vreme">
        <header className="stats-workspace-head">
          <StatisticsSegmented options={METRIC_GROUPS} activeKey={groupKey} onChange={changeGroup} label="Grupa pokazatelja" />
          <StatisticsMetricTabs metrics={groupMetrics} activeKey={metricKey} onChange={setMetricKey} />
          {metric.note ? <p className="so-note stats-metric-note">{metric.note}</p> : null}
        </header>
        <div className="stats-controls">
          {isPopulation ? <StatisticsSegmented options={BREAKDOWNS} activeKey={breakdown} onChange={setBreakdown} label="Raspodela stanovnistva" /> : null}
          {byNationality ? (
            <>
              <label className="stats-select">
                <span className="stats-control-label">Za</span>
                <select value={scope} onChange={(event) => setScope(event.target.value)}>
                  <option value={WORLD_KEY}>Ceo svet</option>
                  {states.map((state) => (
                    <option key={state.id} value={String(state.id)}>{state.name}{state.isConfederation ? ' (konfederacija)' : ''}</option>
                  ))}
                </select>
              </label>
              <StatisticsSegmented options={NATIONALITY_MODES} activeKey={shareMode} onChange={setShareMode} label="Broj ili udeo" />
            </>
          ) : (
            <>
              <StatisticsSeriesPicker
                label="Drzave na grafikonu"
                items={states.map((state) => ({
                  id: state.id,
                  label: state.name,
                  color: state.color ?? DEFAULT_COLOR,
                  hint: state.isConfederation ? 'Konfederacija (zbir clanica)' : undefined
                }))}
                selectedIds={selectedIds}
                onChange={setSelectedIds}
                presets={presets}
              />
              <StatisticsStatesPresets
                simulationId={simulationId}
                states={states}
                selectedIds={selectedIds}
                onApply={setSelectedIds}
              />
              <p className="stats-selection-persist ui-muted">
                {hasSavedSelection
                  ? 'Poslednji izbor se pamti za ovu partiju (ostaje posle osvjezavanja).'
                  : 'Oznaci drzave — poslednji izbor se automatski cuva za ovu partiju.'}
                {hasSavedSelection ? (
                  <>
                    {' '}
                    <GameButton variant="ghost" onClick={forgetSavedSelection}>Zaboravi poslednji</GameButton>
                  </>
                ) : null}
              </p>
            </>
          )}
        </div>
        {byNationality ? (
          <StatisticsNationalityView turns={turns} states={states} nationalities={nationalities} scope={scope} modeKey={shareMode} />
        ) : (
          <>
            <StatisticsLineChart
              turns={turns}
              lines={selected.map((state) => ({ key: state.id, label: state.name, color: state.color ?? DEFAULT_COLOR, values: seriesValues(state.series, readValue) }))}
              formatValue={metric.format}
              emptyText="Izaberi bar jednu drzavu."
            />
            {selected.length > 0 ? (
              <div className="stats-insights">
                <StatisticsSummaryTable
                  nameLabel="Drzava"
                  format={metric.format}
                  rows={selected.map((state) => ({ id: state.id, label: state.name, color: state.color ?? DEFAULT_COLOR, summary: summarizeValues(state.series, readValue) }))}
                />
              </div>
            ) : null}
          </>
        )}
      </GamePanel>
      <GamePanel chamfered={false} className="economy-card stats-card" title="Vojska drzave po kategorijama">
        <header className="stats-workspace-head is-row">
          <label className="stats-select">
            <span className="stats-control-label">Drzava</span>
            <select value={focusedId ?? ''} onChange={(event) => setFocusedId(Number(event.target.value))}>
              {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
            </select>
          </label>
        </header>
        <StatisticsCategoryChart turns={turns} series={focused?.series} categories={categories} emptyText="Drzava nema snimaka." />
      </GamePanel>
    </>
  );
}

export default StatisticsStatesPanel;
