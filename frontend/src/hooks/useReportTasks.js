import { buildTaskRows } from '../utils/headquartersDecisionUi';
import { headquartersReturnHref } from '../utils/headquartersReturnUi';
import useTurnTasks from './useTurnTasks';

// „Traži odgovor“ u izvještaju poteza (REQ-SW-1383, REQ-SW-1401): isti spisak i isti redoslijed kao na Središtu, bez savjeta „Može bolje“.
function useReportTasks(simulationId, turnNumber) {
  const { summary, summaryLoading, summaryError, reloadSummary, groups } = useTurnTasks(simulationId);
  const rows = buildTaskRows(groups.filter((group) => group.key !== 'better'), {
    simulationId, turnNumber, getReturn: (key) => headquartersReturnHref({ simulationId, search: '' }, key)
  });
  return { rows, failedSources: summary?.tasks?.failedSources ?? [], isLoading: summaryLoading, error: summaryError, hasData: Boolean(summary), reload: reloadSummary };
}

export default useReportTasks;
