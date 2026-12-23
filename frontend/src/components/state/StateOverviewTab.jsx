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
import StateOverviewDesk from './StateOverviewDesk';
import ConfederationTakeoverPanel from './ConfederationTakeoverPanel';
import DissolutionChoicePanel from './DissolutionChoicePanel';
import StateActionQueue from './overview/StateActionQueue';
import StateSettlementCard from './overview/StateSettlementCard';
import StateStandingCard from './overview/StateStandingCard';
import StateTerritoryCard from './overview/StateTerritoryCard';
import StateTrendTiles from './overview/StateTrendTiles';

// Pregled "Moje države" (REQ-SW-622, REQ-SW-956): odluke koje čekaju i upozorenja, novac ovog obračuna, sažetak
// države (pet pokazatelja sa trendom), grafikon razvoja (stari prikaz: mini mapa) i ratovi i odnosi; svaka cjelina vodi do svoje sekcije.
function StateOverviewTab({ simulationId, record, finances, statistics, summary = null, summaryError = '', summaryLoading = false, isMine = false, onOpenSection, desk = false }) {
  const multiplayer = useMultiplayer();
  const navigate = useNavigate();
  const { state, education } = record;
  const overview = useStateOverviewData(simulationId, state.id, state.budget);
  const settlement = finances.record ? resolveSettlement(finances.record) : null;
  const sharedSummary = desk && summary?.stateIds?.length > 1;
  const trends = useMemo(() => buildStateTrends({ statistics, record }), [statistics, record]);
  const alerts = buildStateAlerts(state, education, { populationChange: trends.find(({ key }) => key === 'population')?.delta });
  const queue = buildCommandQueue({ summary: isMine && !sharedSummary ? summary : null, alerts, settlement, simulationId });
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

  const takeoverRecord = summary?.confederationTakeover;
  const hasTakeoverMembers = Boolean(takeoverRecord?.available && takeoverRecord.members?.length);
  const hasScopedTakeover = hasTakeoverMembers && Number(takeoverRecord.confederationStateId) === Number(state.id);
  const confederationTakeover = isMine && hasTakeoverMembers && (!desk || hasScopedTakeover)
    ? <ConfederationTakeoverPanel simulationId={simulationId} takeover={takeoverRecord} onDone={onTakeover} /> : null;
  // Poslije mirnog raspuštanja KF (REQ-SW-1319) izbor je na stranici države koju igrač sada vodi.
  const dissolutionChoice = summary?.dissolutionChoice;
  const hasDissolutionChoice = isMine && dissolutionChoice?.available
    && (dissolutionChoice.currentStateIds ?? []).map(Number).includes(Number(state.id));
  const onDissolutionChoice = async (result) => {
    await multiplayer.reloadOwnership?.();
    if (result?.stateId && Number(result.stateId) !== Number(state.id)) navigate(`/simulations/${simulationId}/states/${result.stateId}`);
  };
  const dissolutionPanel = hasDissolutionChoice
    ? <DissolutionChoicePanel simulationId={simulationId} choice={dissolutionChoice} onDone={onDissolutionChoice} /> : null;
  const queueProps = {
    items: queue, onAction, error: isMine ? summaryError : '', homeTo: isMine ? `/simulations/${simulationId}` : null
  };
  const moneyProps = { finances, settlement, onOpenSection };
  const standingProps = { standing, isLoading: !standing && (overview.wars === undefined || overview.relations === undefined), onOpenSection };
  const territoryProps = { simulationId, mapRecord: overview.map, state, stateColor: resolveStateColor(state) };
  if (desk) return <StateOverviewDesk
    queueProps={{
      ...queueProps, loading: isMine && summaryLoading,
      playerItems: sharedSummary ? buildCommandQueue({ summary, simulationId }) : []
    }}
    takeover={dissolutionPanel} footer={confederationTakeover} moneyProps={moneyProps} standingProps={standingProps}
    developmentProps={{ simulationId, record, statistics, mapRecord: overview.map }} trends={trends} onOpenSection={onOpenSection} />;

  return (
    <div className="so-grid">
      <StateActionQueue {...queueProps}>{dissolutionPanel}</StateActionQueue>
      <StateSettlementCard {...moneyProps} />
      <StateTrendTiles trends={trends} onOpenSection={onOpenSection} />
      <StateTerritoryCard {...territoryProps} />
      <StateStandingCard {...standingProps} />
      {confederationTakeover}
    </div>
  );
}

export default StateOverviewTab;
