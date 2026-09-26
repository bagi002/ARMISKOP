import { useState } from 'react';
import { CATEGORY_MODES, categoryLines } from '../utils/statisticsUi';
import StatisticsLineChart from './StatisticsLineChart';

// Kretanje poena ili broja komada po kategorijama naoruzanja za jednu drzavu ili vojsku.
function StatisticsCategoryChart({ turns, series, categories, emptyText }) {
  const [modeKey, setModeKey] = useState('points');
  const mode = CATEGORY_MODES.find((item) => item.key === modeKey);
  return (
    <>
      <div className="stats-segmented" role="group" aria-label="Prikaz po kategorijama">
        {CATEGORY_MODES.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`stats-segment ${item.key === modeKey ? 'active' : ''}`}
            onClick={() => setModeKey(item.key)}
          >
            {item.label}
          </button>
        ))}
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
