import { useState } from 'react';
import { formatRoundedNumber } from '../utils/displayNumber.js';
import { paletteColor, seriesValues, summarizeValues } from '../utils/statisticsUi';
import { topIds } from '../utils/statisticsOverviewUi';
import { EmptyState, GamePanel } from './ui';
import StatisticsCategoryChart from './StatisticsCategoryChart';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsSeriesPicker from './StatisticsSeriesPicker';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const DEFAULT_SELECTION = 8;
const readPoints = (point) => point.points;

function StatisticsArmiesPanel({ turns, armies, categories }) {
  const colored = armies.map((army, index) => ({ ...army, color: paletteColor(index), label: `${army.name} (${army.stateName})` }));
  // Najjace vojske su podrazumijevani izbor (REQ-SW-500, REQ-SW-631), a ne prve po redu.
  const [selectedIds, setSelectedIds] = useState(() => topIds(armies, readPoints, DEFAULT_SELECTION));
  const [focusedId, setFocusedId] = useState(() => topIds(armies, readPoints, 1)[0] ?? armies[0]?.id ?? null);
  const selected = colored.filter((army) => selectedIds.includes(army.id));
  const focused = colored.find((army) => army.id === Number(focusedId)) ?? null;

  if (armies.length === 0) {
    return (
      <GamePanel chamfered={false} className="economy-card" title="Vojske">
        <EmptyState title="Nema vojski" message="U simulaciji jos nema vojski." />
      </GamePanel>
    );
  }

  return (
    <>
      <GamePanel chamfered={false} className="economy-card stats-card stats-workspace" title="Poeni vojski kroz vreme">
        <p className="so-note stats-metric-note">Zbir poena naoruzanja svake vojske na kraju poteza.</p>
        <div className="stats-controls">
          <StatisticsSeriesPicker
            label="Vojske na grafikonu"
            items={colored.map((army) => ({ id: army.id, label: army.label, color: army.color }))}
            selectedIds={selectedIds}
            onChange={setSelectedIds}
            presets={[{ key: 'top5', label: 'Top 5', ids: topIds(armies, readPoints, 5) }]}
          />
        </div>
        <StatisticsLineChart
          turns={turns}
          lines={selected.map((army) => ({ key: army.id, label: army.label, color: army.color, values: seriesValues(army.series, readPoints) }))}
          formatValue={formatRoundedNumber}
          emptyText="Izaberi bar jednu vojsku."
        />
        {selected.length > 0 ? (
          <div className="stats-insights">
            <StatisticsSummaryTable
              nameLabel="Vojska"
              format={formatRoundedNumber}
              rows={selected.map((army) => ({ id: army.id, label: army.label, color: army.color, summary: summarizeValues(army.series, readPoints) }))}
            />
          </div>
        ) : null}
      </GamePanel>
      <GamePanel chamfered={false} className="economy-card stats-card" title="Vojska po kategorijama">
        <header className="stats-workspace-head is-row">
          <label className="stats-select">
            <span className="stats-control-label">Vojska</span>
            <select value={focusedId ?? ''} onChange={(event) => setFocusedId(Number(event.target.value))}>
              {colored.map((army) => <option key={army.id} value={army.id}>{army.label}</option>)}
            </select>
          </label>
        </header>
        <StatisticsCategoryChart turns={turns} series={focused?.series} categories={categories} emptyText="Vojska nema snimaka." />
      </GamePanel>
    </>
  );
}

export default StatisticsArmiesPanel;
