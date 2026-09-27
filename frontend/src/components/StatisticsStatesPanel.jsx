import { useState } from 'react';
import { STATE_METRICS, seriesValues, summarizeValues } from '../utils/statisticsUi';
import StatisticsCategoryChart from './StatisticsCategoryChart';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsSeriesPicker from './StatisticsSeriesPicker';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const DEFAULT_SELECTION = 8;

function StatisticsStatesPanel({ turns, states, categories }) {
  const [metricKey, setMetricKey] = useState('territory');
  const [selectedIds, setSelectedIds] = useState(() => states.filter((state) => !state.isConfederation).slice(0, DEFAULT_SELECTION).map((state) => state.id));
  const [focusedId, setFocusedId] = useState(() => states[0]?.id ?? null);
  const metric = STATE_METRICS.find((item) => item.key === metricKey);
  const selected = states.filter((state) => selectedIds.includes(state.id));
  const readValue = (point) => point[metricKey];
  const focused = states.find((state) => state.id === Number(focusedId)) ?? null;

  return (
    <>
      <section className="panel-card economy-card stats-card">
        <div className="economy-toolbar">
          <h2>Drzave kroz vreme</h2>
          <div className="stats-segmented" role="group" aria-label="Pokazatelj">
            {STATE_METRICS.map((item) => (
              <button key={item.key} type="button" className={`stats-segment ${item.key === metricKey ? 'active' : ''}`} onClick={() => setMetricKey(item.key)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
        {metric.note ? <p className="muted-text">{metric.note}</p> : null}
        <StatisticsSeriesPicker
          items={states.map((state) => ({ id: state.id, label: state.name, color: state.color ?? '#6b7a74', hint: state.isConfederation ? 'Konfederacija (zbir clanica)' : undefined }))}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
        />
        <StatisticsLineChart
          turns={turns}
          lines={selected.map((state) => ({ key: state.id, label: state.name, color: state.color ?? '#6b7a74', values: seriesValues(state.series, readValue) }))}
          formatValue={metric.format}
          emptyText="Izaberi bar jednu drzavu."
        />
        {selected.length > 0 ? (
          <StatisticsSummaryTable
            nameLabel="Drzava"
            format={metric.format}
            rows={selected.map((state) => ({ id: state.id, label: state.name, color: state.color ?? '#6b7a74', summary: summarizeValues(state.series, readValue) }))}
          />
        ) : null}
      </section>
      <section className="panel-card economy-card stats-card">
        <div className="economy-toolbar">
          <h2>Vojska drzave po kategorijama</h2>
          <select value={focusedId ?? ''} aria-label="Drzava" onChange={(event) => setFocusedId(Number(event.target.value))}>
            {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
          </select>
        </div>
        <StatisticsCategoryChart turns={turns} series={focused?.series} categories={categories} emptyText="Drzava nema snimaka." />
      </section>
    </>
  );
}

export default StatisticsStatesPanel;
