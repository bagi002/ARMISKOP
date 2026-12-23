import { useCallback, useEffect, useState } from 'react';
import { saveArmyBudgetShares, transferArmyBudget } from '../api/simulationStateFinanceApi';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Budzeti vojski drzave (REQ-SW-387, REQ-SW-388); posle izmjene javlja roditelju da osvjezi kase.
function useArmyBudgets(simulationId, stateId, onChanged) {
  const { record: view, setRecord: setView, loadRecord } = useScreenRecord(screenRecords.armyBudgets(simulationId, stateId));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setView(await loadRecord());
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [loadRecord, setView]);

  useEffect(() => { reload(); }, [reload]);

  const apply = async (action) => {
    const next = await action();
    setView(next);
    onChanged?.();
    return next;
  };

  return {
    view,
    error,
    loading,
    reload,
    saveShares: (shares) => apply(() => saveArmyBudgetShares(simulationId, stateId, shares)),
    transfer: (transfer) => apply(() => transferArmyBudget(simulationId, stateId, transfer))
  };
}

export default useArmyBudgets;
