import { useState } from 'react';
import { METRIC_GROUPS, metricsOfGroup } from '../utils/statisticsExtraMetrics';
import { STATE_METRICS, seriesValues, summarizeValues } from '../utils/statisticsUi';
import { topIds } from '../utils/statisticsOverviewUi';
import { NATIONALITY_MODES, WORLD_KEY } from '../utils/statisticsNationalityUi';
import { GamePanel } from './ui';
import StatisticsCategoryChart from './StatisticsCategoryChart';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsMetricTabs from './StatisticsMetricTabs';
import StatisticsNationalityView from './StatisticsNationalityView';
import StatisticsSegmented from './StatisticsSegmented';
import StatisticsSeriesPicker from './StatisticsSeriesPicker';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const DEFAULT_SELECTION = 8;
const DEFAULT_COLOR = '#6b7a74';
const BREAKDOWNS = [
  { key: 'states', label: 'Po drzavama' },
  { key: 'nationality', label: 'Po nacionalnosti' }
];

const metricReader = (key) => (point) => point[key];

// initialStateId/initialMetricKey: drzava i pokazatelj otvoreni iz Pregleda (REQ-SW-500, REQ-SW-631).
function StatisticsStatesPanel({ turns, states, categories, nationalities, initialStateId = null, initialMetricKey = null }) {
  const [metricKey, setMetricKey] = useState(() => (STATE_METRICS.some((item) => item.key === initialMetricKey) ? initialMetricKey : 'armyPoints'));
  const [breakdown, setBreakdown] = useState('states');
  const [scope, setScope] = useState(WORLD_KEY);
  const [shareMode, setShareMode] = useState('count');
  const [selectedIds, setSelectedIds] = useState(() => {
    const top = topIds(states, metricReader(metricKey), DEFAULT_SELECTION);
    return initialStateId && !top.includes(initialStateId) ? [initialStateId, ...top].slice(0, DEFAULT_SELECTION) : top;
  });
  const [focusedId, setFocusedId] = useState(() => initialStateId ?? topIds(states, metricReader('armyPoints'), 1)[0] ?? states[0]?.id ?? null);
  const metric = STATE_METRICS.find((item) => item.key === metricKey);
  const [groupKey, setGroupKey] = useState('all');
  const groupMetrics = metricsOfGroup(STATE_METRICS, groupKey);
  const changeGroup = (key) => {
    setGroupKey(key);
    const visible = metricsOfGroup(STATE_METRICS, key);
    if (!visible.some((item) => item.key === metricKey)) setMetricKey(visible[0].key);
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
            <StatisticsSeriesPicker
              label="Drzave na grafikonu"
              items={states.map((state) => ({ id: state.id, label: state.name, color: state.color ?? DEFAULT_COLOR, hint: state.isConfederation ? 'Konfederacija (zbir clanica)' : undefined }))}
              selectedIds={selectedIds}
              onChange={setSelectedIds}
              presets={presets}
            />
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
