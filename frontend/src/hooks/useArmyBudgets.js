import { useCallback, useEffect, useState } from 'react';
import { fetchArmyBudgets, saveArmyBudgetShares, transferArmyBudget } from '../api/simulationStateFinanceApi';

// Budzeti vojski drzave (REQ-SW-387, REQ-SW-388); posle izmjene javlja roditelju da osvjezi kase.
function useArmyBudgets(simulationId, stateId, onChanged) {
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setView(await fetchArmyBudgets(simulationId, stateId));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [simulationId, stateId]);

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
