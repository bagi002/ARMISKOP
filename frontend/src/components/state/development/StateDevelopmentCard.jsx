import { useMemo } from 'react';
import useStateMilestones from '../../../hooks/useStateMilestones';
import { buildDevelopmentChart, buildNeighborRank, listNeighborIds } from '../../../utils/stateDevelopmentUi';
import { buildStateMiniMap } from '../../../utils/stateMiniMapUi';
import { GameButton, GamePanel } from '../../ui';
import DevelopmentChart from './DevelopmentChart';
import StateFacts from './StateFacts';

const SECTION_ACTIONS = { people: 'Stanovništvo i obrazovanje', armies: 'Ministarstvo odbrane', economy: 'Ekonomija', cities: 'Gradovi' };

function countLosses(mapRecord, state) {
  if (!mapRecord) return null;
  return buildStateMiniMap(mapRecord, state)?.occupied.filter((zone) => zone.isLoss).length ?? 0;
}

// „Razvoj države“ (REQ-SW-1424): grafikon izabranog pokazatelja i lična karta umjesto druge karte iste teritorije.
function StateDevelopmentCard({ simulationId, record, statistics, mapRecord, metricKey, onOpenSection }) {
  const { state } = record;
  const milestones = useStateMilestones(simulationId, state.id, record.simulation?.turnNumber);
  const chart = useMemo(() => buildDevelopmentChart({ statistics, record, metricKey, milestones }), [metricKey, milestones, record, statistics]);
  const neighborIds = useMemo(() => listNeighborIds(mapRecord, state), [mapRecord, state]);
  const rank = useMemo(() => buildNeighborRank({ statistics, state, metricKey, neighborIds }), [metricKey, neighborIds, state, statistics]);
  const occupiedCount = useMemo(() => countLosses(mapRecord, state), [mapRecord, state]);
  const hasUprising = Boolean(state.isExile && state.canManage);
  return (
    <GamePanel className="ks-plate is-fill ks-development" eyebrow={chart.isEmpty ? null : chart.summary} title={`Razvoj države: ${chart.label}`}>
      <GameButton className="ks-dev-open" size="small" onClick={() => onOpenSection(chart.section)}>{SECTION_ACTIONS[chart.section]} ›</GameButton>
      <div className="ks-dev-body">
        {chart.isEmpty ? <p className="ks-dev-empty">Trend stiže poslije prvog poteza.</p> : <DevelopmentChart chart={chart} />}
        <aside className="ks-dev-side" aria-label="Lična karta države">
          {state.isExile ? <p className="ks-dev-exile"><strong>Država je u egzilu</strong>Ustanak je put do povratka na teritoriju.</p> : null}
          <StateFacts simulationId={simulationId} record={record} occupiedCount={occupiedCount} rank={rank} />
          <div className="ks-dev-actions">
            <GameButton size="small" variant="primary" onClick={() => onOpenSection(hasUprising ? 'uprising' : 'cities')}>{hasUprising ? 'Otvori Ustanak' : 'Otvori gradove'}</GameButton>
            <GameButton size="small" variant="ghost" to={`/simulations/${simulationId}/map`}>Glavna mapa ›</GameButton>
          </div>
        </aside>
      </div>
    </GamePanel>
  );
}

export default StateDevelopmentCard;
