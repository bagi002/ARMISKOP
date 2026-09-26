import { useCallback, useEffect, useState } from 'react';
import {
  addSimulationBattleReinforcements,
  concludeSimulationBattle,
  fetchSimulationBattleDetail,
  withdrawSimulationBattleUnits
} from '../api/simulationBattlesApi';
import { fetchSimulationWarDetail } from '../api/simulationWarsApi';

function useSimulationBattleDetails(simulationId, warId, battleId) {
  const [detail, setDetail] = useState(null);
  const [warForces, setWarForces] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [reinforcementSide, setReinforcementSide] = useState(null);
  const [withdrawalSide, setWithdrawalSide] = useState(null);
  const [actionError, setActionError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      const battleDetail = await fetchSimulationBattleDetail(simulationId, warId, battleId);
      setDetail(battleDetail);

      if (battleDetail.battle.status === 'active') {
        const warDetail = await fetchSimulationWarDetail(simulationId, warId);
        setWarForces(warDetail.forces ?? []);
      }
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setIsLoading(false);
    }
  }, [battleId, simulationId, warId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runMutation = useCallback(
    async (mutation) => {
      setIsSaving(true);
      setActionError('');

      try {
        setDetail(await mutation());
        setReinforcementSide(null);
        setWithdrawalSide(null);
        await loadDetail();
      } catch (mutationError) {
        setActionError(mutationError.message);
      } finally {
        setIsSaving(false);
      }
    },
    [loadDetail]
  );

  const actions = {
    reload: loadDetail,
    setActiveTab,
    openReinforcement: (side) => {
      setActionError('');
      setWithdrawalSide(null);
      setReinforcementSide(side);
    },
    closeReinforcement: () => {
      if (!isSaving) {
        setReinforcementSide(null);
      }
    },
    openWithdrawal: (side) => {
      setActionError('');
      setReinforcementSide(null);
      setWithdrawalSide(side);
    },
    closeWithdrawal: () => {
      if (!isSaving) {
        setWithdrawalSide(null);
      }
    },
    sendReinforcements: (payload) =>
      runMutation(() =>
        addSimulationBattleReinforcements(simulationId, warId, battleId, {
          ...payload,
          expectedVersion: detail?.battle.version
        })
      ),
    withdrawUnits: (payload) =>
      runMutation(() =>
        withdrawSimulationBattleUnits(simulationId, warId, battleId, {
          ...payload,
          expectedVersion: detail?.battle.version
        })
      ),
    concludeBattle: (role) =>
      runMutation(() =>
        concludeSimulationBattle(simulationId, warId, battleId, { role, expectedVersion: detail?.battle.version })
      )
  };

  return {
    detail,
    warForces,
    isLoading,
    error,
    activeTab,
    reinforcementSide,
    withdrawalSide,
    actionError,
    isSaving,
    actions
  };
}

export default useSimulationBattleDetails;
