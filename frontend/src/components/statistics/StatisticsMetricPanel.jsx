import { useState } from 'react';
import { seriesValues, summarizeValues } from '../../utils/statisticsUi';
import { GamePanel } from '../ui';
import StatisticsChartView from '../StatisticsChartView';
import StatisticsSegmented from '../StatisticsSegmented';
import StatisticsSeriesPicker from '../StatisticsSeriesPicker';
import StatisticsSummaryTable from '../StatisticsSummaryTable';

// Izbor pokazatelja + izbor serija + grafikon ili tabela po potezima + tabela promjena (REQ-SW-182, REQ-SW-631, REQ-SW-1080).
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
    <GamePanel className="economy-card stats-card" title={title}>
      {toolbarExtra ? <div className="economy-toolbar">{toolbarExtra}</div> : null}
      {metrics.length > 1 ? (
        <StatisticsSegmented options={metrics} activeKey={metric.key} onChange={setMetricKey} label="Pokazatelj" className="is-wrapping" />
      ) : null}
      {metric.note ? <p className="so-note">{metric.note}</p> : null}
      <StatisticsSeriesPicker
        items={items.map((item) => ({ id: item.id, label: item.label, color: item.color, hint: item.hint }))}
        selectedIds={selectedIds}
        onChange={setSelectedIds}
      />
      <StatisticsChartView
        turns={turns}
        lines={selected.map((item) => ({ key: item.id, label: item.label, color: item.color, values: item.values }))}
        formatValue={metric.format}
        unit={metric.unit}
        label={metric.label}
        emptyText={emptyText}
      />
      {selected.length > 0 ? (
        <StatisticsSummaryTable
          nameLabel={nameLabel}
          format={metric.format}
          rows={selected.map((item) => ({ id: item.id, label: item.label, color: item.color, summary: summarizeValues(item.series, readValue) }))}
        />
      ) : null}
    </GamePanel>
  );
}

export default StatisticsMetricPanel;
