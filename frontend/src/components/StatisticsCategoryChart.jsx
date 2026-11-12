import { useState } from 'react';
import { CATEGORY_MODES, categoryLines } from '../utils/statisticsUi';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsSegmented from './StatisticsSegmented';

// Kretanje poena ili broja komada po kategorijama naoruzanja za jednu drzavu ili vojsku.
function StatisticsCategoryChart({ turns, series, categories, emptyText }) {
  const [modeKey, setModeKey] = useState('points');
  const mode = CATEGORY_MODES.find((item) => item.key === modeKey);
  return (
    <>
      <div className="stats-controls">
        <StatisticsSegmented options={CATEGORY_MODES} activeKey={modeKey} onChange={setModeKey} label="Prikaz po kategorijama" />
      </div>
      <StatisticsLineChart
        turns={turns}
        lines={series ? categoryLines(series, categories, modeKey) : []}
        formatValue={mode.format}
        emptyText={emptyText}
      />
    </>
  );
}

export default StatisticsCategoryChart;
