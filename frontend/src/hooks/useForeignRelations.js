import { useCallback, useMemo } from 'react';
import { buildRelationRows } from '../utils/relationsUi';
import { screenRecords } from '../utils/screenRecords';
import useActionToasts from './useActionToasts';
import useDiplomacy from './useDiplomacy';
import useRelationsRefresh from './useRelationsRefresh';
import useRetryableRecord from './useRetryableRecord';

// Odnosi moje države i poređenje sa tuđom (REQ-SW-1391); poslije ponude, ulaganja u ambasadu ili poteza osvježava se oboje.
function useForeignRelations(simulationId, ownId, otherId, turnNumber) {
  const diplomacy = useDiplomacy(screenRecords.relations(simulationId, ownId));
  const comparison = useRetryableRecord(screenRecords.comparison(simulationId, ownId, otherId));
  const { reload: reloadRelations, record } = diplomacy;
  const { reload: reloadComparison } = comparison;
  const reload = useCallback(() => {
    reloadComparison();
    return reloadRelations();
  }, [reloadComparison, reloadRelations]);
  useActionToasts({ notice: diplomacy.notice, error: record ? diplomacy.error : '' });
  useRelationsRefresh(simulationId, turnNumber, reload);
  const row = useMemo(() => (record?.state.id === Number(ownId)
    ? buildRelationRows(Number(ownId), record).find((entry) => entry.stateId === Number(otherId)) ?? null
    : null), [record, ownId, otherId]);
  return { diplomacy, comparison, row, reload };
}

export default useForeignRelations;
