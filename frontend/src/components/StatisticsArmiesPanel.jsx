import { useState } from 'react';
import { formatRoundedNumber } from '../utils/displayNumber.js';
import { paletteColor, seriesValues } from '../utils/statisticsUi';
import { statisticsSummaryRow } from '../utils/statisticsDeskUi';
import { topIds } from '../utils/statisticsOverviewUi';
import { EmptyState, GamePanel } from './ui';
import StatisticsCategoryChart from './StatisticsCategoryChart';
import StatisticsChartView from './StatisticsChartView';
import StatisticsSeriesPicker from './StatisticsSeriesPicker';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const DEFAULT_SELECTION = 8;
const readPoints = (point) => point.points;

function StatisticsArmiesPanel({ turns, armies, categories, desk = false, viewState, compareIds = null, onCompareChange }) {
  const colored = armies.map((army, index) => ({ ...army, color: paletteColor(index), label: `${army.name} (${army.stateName})` }));
  // Najjace vojske su podrazumijevani izbor (REQ-SW-500, REQ-SW-631), a ne prve po redu.
  const [localSelection, setLocalSelection] = useState(() => topIds(armies, readPoints, DEFAULT_SELECTION));
  const [focusedId, setFocusedId] = useState(() => topIds(armies, readPoints, 1)[0] ?? armies[0]?.id ?? null);
  const selectedIds = compareIds ?? localSelection;
  const changeSelection = desk ? onCompareChange : setLocalSelection;
  const selected = colored.filter((army) => selectedIds.includes(army.id));
  const focused = colored.find((army) => army.id === Number(focusedId)) ?? null;

  const lines = selected.map((army) => ({
    key: army.id, label: army.label, color: army.color,
    hasSnapshots: army.series.length > 0, values: seriesValues(army.series, readPoints)
  }));
  const picker = (
    <StatisticsSeriesPicker
      label="Vojske na grafikonu"
      items={colored.map((army) => ({ id: army.id, label: army.label, color: army.color }))}
      selectedIds={selectedIds}
      onChange={changeSelection}
      presets={[{ key: 'top5', label: 'Top 5', ids: topIds(armies, readPoints, 5) }]}
    />
  );

  if (armies.length === 0) {
    return (
      <GamePanel className="economy-card" title="Vojske">
        <EmptyState title="Nema vojski" message="U partiji još nema vojski." />
      </GamePanel>
    );
  }

  return (
    <>
      <GamePanel className="economy-card stats-card stats-workspace" title="Poeni vojski kroz vrijeme">
        <p className="so-note stats-metric-note">Zbir poena naoružanja svake vojske na kraju poteza.</p>
        <div className="stats-controls">
          {desk ? (
            <details className="ks-statistics-picker"><summary>Vojske za poređenje · {selectedIds.length} od {armies.length}</summary>
              {picker}
            </details>
          ) : picker}
        </div>
        <StatisticsChartView
          turns={turns}
          desk={desk}
          viewState={viewState}
          lines={lines}
          formatValue={formatRoundedNumber}
          unit="poena"
          label="Poeni vojski"
          emptyText="Izaberi bar jednu vojsku."
        />
        {selected.length > 0 ? (
          <div className="stats-insights">
            <StatisticsSummaryTable
              nameLabel="Vojska"
              format={formatRoundedNumber}
              rows={selected.map((army, index) => statisticsSummaryRow(army.series, lines[index], readPoints, desk))}
            />
          </div>
        ) : null}
      </GamePanel>
      <GamePanel className="economy-card stats-card" title="Vojska po kategorijama">
        <header className="stats-workspace-head is-row">
          <label className="stats-select">
            <span className="stats-control-label">Vojska</span>
            <select value={focusedId ?? ''} onChange={(event) => setFocusedId(Number(event.target.value))}>
              {colored.map((army) => <option key={army.id} value={army.id}>{army.label}</option>)}
            </select>
          </label>
        </header>
        <StatisticsCategoryChart desk={desk} turns={turns} series={focused?.series} subject={focused?.label} categories={categories} emptyText="Vojska nema snimaka." />
      </GamePanel>
    </>
  );
}

export default StatisticsArmiesPanel;
