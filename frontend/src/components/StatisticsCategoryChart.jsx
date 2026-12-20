import { useState } from 'react';
import { CATEGORY_MODES, categoryLines } from '../utils/statisticsUi';
import StatisticsChartView from './StatisticsChartView';
import StatisticsSegmented from './StatisticsSegmented';

// Kretanje poena ili broja komada po kategorijama naoružanja za jednu državu ili vojsku (REQ-SW-1080: grafikon ili tabela).
function StatisticsCategoryChart({ turns, series, categories, emptyText, desk = false, subject }) {
  const [modeKey, setModeKey] = useState('points');
  const mode = CATEGORY_MODES.find((item) => item.key === modeKey);
  return (
    <>
      <div className="stats-controls">
        <StatisticsSegmented options={CATEGORY_MODES} activeKey={modeKey} onChange={setModeKey} label="Prikaz po kategorijama" />
      </div>
      <StatisticsChartView
        desk={desk}
        turns={turns}
        lines={series ? categoryLines(series, categories, modeKey) : []}
        formatValue={mode.format}
        unit={mode.unit}
        label={`Kategorije naoružanja: ${mode.label.toLowerCase()}${desk && subject ? ` · ${subject}` : ''}`}
        emptyText={emptyText}
      />
    </>
  );
}

export default StatisticsCategoryChart;
