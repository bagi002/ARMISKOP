import { useState } from 'react';
import { CHART_VIEWS } from '../utils/statisticsChartUi';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsSegmented from './StatisticsSegmented';
import StatisticsSeriesTable from './StatisticsSeriesTable';
import { EmptyState } from './ui';

// Grafikon ili tabela po potezima nad istim serijama (REQ-SW-1080); izbor prikaza ostaje pri promjeni pokazatelja.
function StatisticsChartView({ turns, lines, formatValue, unit, label, emptyText }) {
  const [view, setView] = useState('chart');
  if (turns.length === 0 || lines.length === 0) return <EmptyState title="Nema serija" message={emptyText ?? 'Nema podataka za prikaz.'} />;
  return (
    <div className="stats-chart-view">
      <div className="stats-chart-view-bar">
        <StatisticsSegmented options={CHART_VIEWS} activeKey={view} onChange={setView} label={`Prikaz: ${label}`} />
      </div>
      {view === 'table' ? (
        <StatisticsSeriesTable turns={turns} lines={lines} formatValue={formatValue} unit={unit} label={label} />
      ) : (
        <StatisticsLineChart turns={turns} lines={lines} formatValue={formatValue} unit={unit} label={label} emptyText={emptyText} />
      )}
    </div>
  );
}

export default StatisticsChartView;
