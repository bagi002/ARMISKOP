import { useMultiplayer } from '../context/MultiplayerContext';
import { buildTaskGroups, countHiddenTasks } from '../utils/headquartersTasksUi';
import { splitProposals } from '../utils/multiplayerOwnershipUi';
import useHeadquarters from './useHeadquarters';
import useHiddenTasks from './useHiddenTasks';

// Jedan spisak „Za ovaj potez“ (REQ-SW-1401) za Središte, Depeše i izvještaj poteza: isti zapis, iste grupe, isti broj.
// Nov ili riješen predlog drugog igrača stiže kroz stanje partije, pa tada ponovo čita spisak.
function useTurnTasks(simulationId, { withLists = true } = {}) {
  const { player, ownedStates, status } = useMultiplayer();
  const awaitingMe = status?.proposals ? splitProposals(status.proposals, player?.id).awaitingMe : [];
  const { summary, summaryLoading, summaryError, reloadSummary } = useHeadquarters(simulationId, {
    withSummary: true, withLists, refreshKey: awaitingMe.map((proposal) => proposal.id).join(',')
  });
  const turnNumber = summary?.tasks?.turnNumber ?? null;
  const { hidden, hideTasks, restoreTasks } = useHiddenTasks(simulationId, player?.id ?? null);
  const groups = buildTaskGroups({ summary, hidden, ownedIds: (ownedStates ?? []).map((state) => Number(state.id)) });
  return {
    summary, summaryLoading, summaryError, reloadSummary, groups, restoreTasks, hideTasks: (items) => hideTasks(items, turnNumber),
    hiddenCount: countHiddenTasks(summary, hidden)
  };
}

export default useTurnTasks;
