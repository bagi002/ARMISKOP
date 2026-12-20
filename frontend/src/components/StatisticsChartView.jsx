import { useState } from 'react';
import { describeStatisticsPeriod } from '../utils/statisticsDeskUi';
import { CHART_VIEWS } from '../utils/statisticsChartUi';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsSegmented from './StatisticsSegmented';
import StatisticsSeriesTable from './StatisticsSeriesTable';
import { EmptyState } from './ui';

// Grafikon ili tabela po potezima nad istim serijama (REQ-SW-1080); izbor prikaza ostaje pri promjeni pokazatelja.
function StatisticsChartView({ turns, lines, formatValue, unit, label, emptyText, desk = false, viewState }) {
  const [localView, setLocalView] = useState('chart');
  const view = viewState?.value ?? localView;
  const setView = viewState?.onChange ?? setLocalView;
  const empty = turns.length === 0 || lines.length === 0;
  if (empty && !desk) return <EmptyState title="Nema serija" message={emptyText ?? 'Nema podataka za prikaz.'} />;
  return (
    <div className={desk ? 'stats-chart-view ks-statistics-comparison' : 'stats-chart-view'}>
      <div className="stats-chart-view-bar">
        {desk ? <div className="ks-statistics-context">
          <h3>{label}</h3>
          <p>{describeStatisticsPeriod(turns)}{unit ? ` · ${unit}` : ''}</p>
        </div> : null}
        <StatisticsSegmented options={CHART_VIEWS} activeKey={view} onChange={setView} label={`Prikaz: ${label}`} />
      </div>
      {empty ? <EmptyState title="Nema serija" message={emptyText ?? 'Nema podataka za prikaz.'} /> : view === 'table' ? (
        <StatisticsSeriesTable desk={desk} turns={turns} lines={lines} formatValue={formatValue} unit={unit} label={label} />
      ) : (
        <StatisticsLineChart desk={desk} turns={turns} lines={lines} formatValue={formatValue} unit={unit} label={label} emptyText={emptyText} />
      )}
    </div>
  );
}

export default StatisticsChartView;
