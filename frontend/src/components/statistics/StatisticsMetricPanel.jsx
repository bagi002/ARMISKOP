import { useState } from 'react';
import { seriesValues, summarizeValues } from '../../utils/statisticsUi';
import StatisticsLineChart from '../StatisticsLineChart';
import StatisticsSeriesPicker from '../StatisticsSeriesPicker';
import StatisticsSummaryTable from '../StatisticsSummaryTable';

// Izbor pokazatelja + izbor serija + grafikon + tabela promena (REQ-SW-182).
// items: [{ id, label, color, series }]; metric.read(point) je opcion, podrazumevano point[metric.key].
function StatisticsMetricPanel({ title, metrics, items, turns, nameLabel, emptyText, defaultSelectedIds, toolbarExtra }) {
  const [metricKey, setMetricKey] = useState(metrics[0].key);
  const [selectedIds, setSelectedIds] = useState(() => defaultSelectedIds ?? items.map((item) => item.id));
  const metric = metrics.find((item) => item.key === metricKey) ?? metrics[0];
  const readValue = metric.read ?? ((point) => point[metric.key]);
  const selected = items
    .filter((item) => selectedIds.includes(item.id))
    .map((item) => ({ ...item, values: seriesValues(item.series, readValue) }))
    .filter((item) => item.values.size > 0);

  return (
    <section className="panel-card economy-card stats-card">
      <div className="economy-toolbar">
        <h2>{title}</h2>
        {toolbarExtra}
      </div>
      {metrics.length > 1 ? (
        <div className="stats-segmented is-wrapping" role="group" aria-label="Pokazatelj">
          {metrics.map((item) => (
            <button key={item.key} type="button" className={`stats-segment ${item.key === metric.key ? 'active' : ''}`} onClick={() => setMetricKey(item.key)}>
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {metric.note ? <p className="muted-text">{metric.note}</p> : null}
      <StatisticsSeriesPicker
        items={items.map((item) => ({ id: item.id, label: item.label, color: item.color, hint: item.hint }))}
        selectedIds={selectedIds}
        onChange={setSelectedIds}
      />
      <StatisticsLineChart
        turns={turns}
        lines={selected.map((item) => ({ key: item.id, label: item.label, color: item.color, values: item.values }))}
        formatValue={metric.format}
        emptyText={emptyText}
      />
      {selected.length > 0 ? (
        <StatisticsSummaryTable
          nameLabel={nameLabel}
          format={metric.format}
          rows={selected.map((item) => ({ id: item.id, label: item.label, color: item.color, summary: summarizeValues(item.series, readValue) }))}
        />
      ) : null}
    </section>
  );
}

export default StatisticsMetricPanel;
