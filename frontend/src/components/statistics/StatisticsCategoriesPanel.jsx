import { resolveFocusedStateId } from '../../utils/statisticsNavigationUi';
import { GamePanel } from '../ui';
import StatisticsCategoryChart from '../StatisticsCategoryChart';

// Kartica "Vojska po kategorijama" (REQ-SW-1314, Issue #757): vojska jedne države po kategorijama naoružanja kroz
// vrijeme. Država je ?state= u adresi; bez nje se prikazuje država sa najviše poena vojske.
function StatisticsCategoriesPanel({ desk = false, turns, states, categories, stateId = null, onStateChange }) {
  const focusedId = resolveFocusedStateId(states, stateId);
  const focused = states.find((state) => state.id === focusedId) ?? null;
  return (
    <GamePanel className="economy-card stats-card stats-categories-card" title="Vojska države po kategorijama">
      <header className="stats-workspace-head is-row">
        <label className="stats-select">
          <span className="stats-control-label">Država</span>
          <select value={focusedId ?? ''} onChange={(event) => onStateChange(Number(event.target.value))}>
            {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
          </select>
        </label>
      </header>
      <StatisticsCategoryChart desk={desk} turns={turns} series={focused?.series} subject={focused?.name} categories={categories} emptyText="Država nema snimaka." />
    </GamePanel>
  );
}

export default StatisticsCategoriesPanel;
