import { useMemo, useState } from 'react';
import { METRIC_GROUPS, metricsOfGroup } from '../../utils/statisticsExtraMetrics';
import { STATE_METRICS } from '../../utils/statisticsUi';
import { buildLeaders, buildOverviewRows, sortOverviewRows } from '../../utils/statisticsOverviewUi';
import { GamePanel } from '../ui';
import StatisticsSegmented from '../StatisticsSegmented';
import StatisticsLeaderCards from './StatisticsLeaderCards';
import StatisticsMilitarySpendingPanel from './StatisticsMilitarySpendingPanel';
import StatisticsOverviewTable from './StatisticsOverviewTable';

// Kartica "Pregled" (REQ-SW-500, REQ-SW-631, REQ-SW-1103): lideri kao StatTile, rang lista na DataTable i
// izdvajanja za vojsku prethodne završene godine (ne zavisi od izabranog perioda).
function StatisticsOverviewPanel({ states, militarySpending, onOpenState }) {
  const [sort, setSort] = useState({ key: 'armyPoints', direction: 'desc' });
  const [groupKey, setGroupKey] = useState('all');
  const [withConfederations, setWithConfederations] = useState(true);
  const hasConfederations = states.some((state) => state.isConfederation);
  const metrics = metricsOfGroup(STATE_METRICS, groupKey);
  const rows = useMemo(
    () => buildOverviewRows(states, STATE_METRICS, { includeConfederations: withConfederations }),
    [states, withConfederations]
  );
  const leaders = useMemo(() => buildLeaders(rows, metrics), [rows, metrics]);
  const onSort = (key) => setSort((current) => ({
    key, direction: current.key === key ? (current.direction === 'desc' ? 'asc' : 'desc') : (key === 'name' ? 'asc' : 'desc')
  }));

  return (
    <>
      <GamePanel className="economy-card stats-card" title="Ko vodi">
        <header className="stats-workspace-head">
          <StatisticsSegmented options={METRIC_GROUPS} activeKey={groupKey} onChange={setGroupKey} label="Grupa pokazatelja" />
          <p className="so-note stats-metric-note">Lider po svakom pokazatelju na kraju posljednjeg poteza i država sa najvećim rastom od prethodnog poteza. Izbor države otvara njen grafikon.</p>
        </header>
        <StatisticsLeaderCards leaders={leaders} onOpenState={onOpenState} />
      </GamePanel>
      <GamePanel className="economy-card stats-card" title="Rang lista država">
        <header className="stats-workspace-head is-row">
          {hasConfederations ? (
            <label className="stats-toggle">
              <input type="checkbox" checked={withConfederations} onChange={(event) => setWithConfederations(event.target.checked)} />
              Prikaži konfederacije (zbir članica; vojsku drži konfederacija)
            </label>
          ) : null}
        </header>
        <p className="so-note stats-metric-note">Ispod vrijednosti je mjesto na rang listi i promjena od prethodnog poteza. Zaglavlje sortira, a red (klik ili Enter) otvara državu.</p>
        <StatisticsOverviewTable
          rows={sortOverviewRows(rows, sort.key, sort.direction)}
          metrics={metrics}
          sort={sort}
          onSort={onSort}
          onOpenState={onOpenState}
        />
      </GamePanel>
      <StatisticsMilitarySpendingPanel spending={militarySpending} />
    </>
  );
}

export default StatisticsOverviewPanel;
