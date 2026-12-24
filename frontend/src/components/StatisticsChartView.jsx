import { useState } from 'react';
import { describeStatisticsPeriod } from '../utils/statisticsDeskUi';
import useChoice from '../hooks/useChoice';
import { statisticsEventMarks } from '../utils/screenPreferences';
import { CHART_VIEWS } from '../utils/statisticsChartUi';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsSegmented from './StatisticsSegmented';
import StatisticsSeriesTable from './StatisticsSeriesTable';
import { EmptyState } from './ui';

// Grafikon ili tabela po potezima nad istim serijama (REQ-SW-1080); izbor prikaza ostaje pri promjeni pokazatelja.
function StatisticsChartView({ turns, lines, formatValue, unit, label, emptyText, desk = false, viewState, events }) {
  const [localView, setLocalView] = useState('chart');
  const view = viewState?.value ?? localView;
  const setView = viewState?.onChange ?? setLocalView;
  const marks = useChoice(statisticsEventMarks);
  const empty = turns.length === 0 || lines.length === 0;
  if (empty && !desk) return <EmptyState title="Nema serija" message={emptyText ?? 'Nema podataka za prikaz.'} />;
  return (
    <div className={desk ? 'stats-chart-view ks-statistics-comparison' : 'stats-chart-view'}>
      <div className="stats-chart-view-bar">
        {desk ? <div className="ks-statistics-context">
          <h3>{label}</h3>
          <p>{describeStatisticsPeriod(turns)}{unit ? ` · ${unit}` : ''}</p>
        </div> : null}
        {events?.length && view !== 'table' ? (
          <label className="stats-events-toggle">
            <input type="checkbox" checked={marks === 'on'} onChange={() => statisticsEventMarks.apply(statisticsEventMarks.next())} />
            Oznake ratova i nezavisnosti
          </label>
        ) : null}
        <StatisticsSegmented options={CHART_VIEWS} activeKey={view} onChange={setView} label={`Prikaz: ${label}`} />
      </div>
      {empty ? <EmptyState title="Nema serija" message={emptyText ?? 'Nema podataka za prikaz.'} /> : view === 'table' ? (
        <StatisticsSeriesTable desk={desk} turns={turns} lines={lines} formatValue={formatValue} unit={unit} label={label} />
      ) : (
        <StatisticsLineChart desk={desk} turns={turns} lines={lines} formatValue={formatValue} unit={unit} label={label} emptyText={emptyText}
          events={marks === 'on' ? events : undefined} />
      )}
    </div>
  );
}

export default StatisticsChartView;
