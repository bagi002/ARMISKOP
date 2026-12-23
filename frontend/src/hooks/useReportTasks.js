import { useMultiplayer } from '../context/MultiplayerContext';
import { buildHeadquartersDecisions } from '../utils/headquartersDecisionUi';
import { buildTaskGroups } from '../utils/headquartersTasksUi';
import { splitProposals } from '../utils/multiplayerOwnershipUi';
import useHeadquarters from './useHeadquarters';

// Grupa čiji spisak nije stigao ostaje jedan red sa brojem i vodi na zajednički prikaz.
function groupRow({ key, label, count, to, action }) {
  return { key: `group-${key}`, title: `${label}: ${count}`, states: [], deadline: Infinity, info: false, to, action };
}

// „Traži odgovor“ u izvještaju poteza (REQ-SW-1383): isti spisak i isti redoslijed kao „Za ovaj potez“ na Središtu.
function useReportTasks(simulationId, turnNumber) {
  const { player, players, ownedStates, status } = useMultiplayer();
  const { summary, summaryLoading, summaryError, reloadSummary } = useHeadquarters(simulationId, { withSummary: true });
  const groups = buildTaskGroups({
    summary, players, playerId: player?.id ?? null, simulationId, ownedIds: (ownedStates ?? []).map((state) => Number(state.id)),
    proposals: status?.proposals ? splitProposals(status.proposals, player?.id).awaitingMe : null
  });
  const rows = [
    ...buildHeadquartersDecisions(groups, turnNumber, { simulationId, search: '' }),
    ...groups.filter((group) => group.key !== 'wars' && !group.items.length).map(groupRow)
  ];
  return { rows, isLoading: summaryLoading, error: summaryError, hasData: Boolean(summary), reload: reloadSummary };
}

export default useReportTasks;
