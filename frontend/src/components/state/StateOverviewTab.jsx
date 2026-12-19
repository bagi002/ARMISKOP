import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useStateOverviewData from '../../hooks/useStateOverviewData';
import { requestOpenDispatch } from '../../utils/dispatchUi';
import { buildStateAlerts } from '../../utils/stateAlertsUi';
import { buildCommandQueue } from '../../utils/stateCommandUi';
import { resolveSettlement } from '../../utils/stateEconomyViewUi';
import { resolveStateColor } from '../../utils/stateOverviewUi';
import { buildStateStanding } from '../../utils/stateStandingUi';
import { buildStateTrends } from '../../utils/stateTrendsUi';
import ConfederationTakeoverPanel from './ConfederationTakeoverPanel';
import StateActionQueue from './overview/StateActionQueue';
import StateSettlementCard from './overview/StateSettlementCard';
import StateStandingCard from './overview/StateStandingCard';
import StateTerritoryCard from './overview/StateTerritoryCard';
import StateTrendTiles from './overview/StateTrendTiles';

// Pregled "Moje države" (REQ-SW-622, REQ-SW-956): odluke koje čekaju i upozorenja, novac ovog obračuna, sažetak
// države (pet pokazatelja sa trendom), mini mapa teritorije i ratovi i odnosi; svaka cjelina vodi do svoje sekcije.
function StateOverviewTab({ simulationId, record, finances, statistics, summary = null, summaryError = '', isMine = false, onOpenSection }) {
  const multiplayer = useMultiplayer();
  const navigate = useNavigate();
  const { state, education } = record;
  const overview = useStateOverviewData(simulationId, state.id, state.budget);
  const settlement = finances.record ? resolveSettlement(finances.record) : null;
  const queue = buildCommandQueue({ summary: isMine ? summary : null, alerts: buildStateAlerts(state, education), settlement, simulationId });
  const trends = useMemo(() => buildStateTrends({ statistics, record }), [statistics, record]);
  const isStandingMissing = overview.wars === null && overview.relations === null;
  const standing = useMemo(() => (overview.wars === undefined || overview.relations === undefined || isStandingMissing ? null : buildStateStanding({
    wars: overview.wars?.wars ?? [], relations: overview.relations?.relations ?? [], treaties: overview.relations?.treaties ?? [], state, simulationId
  })), [overview.wars, overview.relations, isStandingMissing, state, simulationId]);

  const onAction = (action) => {
    if (action.command === 'dispatch') requestOpenDispatch();
    else if (action.command === 'inbox') multiplayer.setInboxOpen?.(true);
    else if (action.section) onOpenSection(action.section, action.view ? { view: action.view } : undefined);
  };
  // Preuzimanje republike (REQ-SW-612): posle prelaza igrac ide na stranicu republike koju sada vodi.
  const onTakeover = async (result) => {
    await multiplayer.reloadOwnership?.();
    if (result?.memberStateId) navigate(`/simulations/${simulationId}/states/${result.memberStateId}`);
  };

  return (
    <div className="so-grid">
      <StateActionQueue items={queue} onAction={onAction} error={isMine ? summaryError : ''} homeTo={isMine ? `/simulations/${simulationId}` : null}>
        {isMine ? <ConfederationTakeoverPanel simulationId={simulationId} takeover={summary?.confederationTakeover} onDone={onTakeover} /> : null}
      </StateActionQueue>
      <StateSettlementCard finances={finances} settlement={settlement} onOpenSection={onOpenSection} />
      <StateTrendTiles trends={trends} onOpenSection={onOpenSection} />
      <StateTerritoryCard simulationId={simulationId} mapRecord={overview.map} state={state} stateColor={resolveStateColor(state)} />
      <StateStandingCard standing={standing} isLoading={!standing && (overview.wars === undefined || overview.relations === undefined)} onOpenSection={onOpenSection} />
    </div>
  );
}

export default StateOverviewTab;
