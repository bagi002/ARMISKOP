import { useCallback, useEffect, useState } from 'react';
import {
  addSimulationBattleReinforcements,
  concludeSimulationBattle,
  fetchSimulationBattleDetail
} from '../api/simulationBattlesApi';
import { fetchSimulationWarDetail } from '../api/simulationWarsApi';

function useSimulationBattleDetails(simulationId, warId, battleId) {
  const [detail, setDetail] = useState(null);
  const [warForces, setWarForces] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('rounds');
  const [reinforcementSide, setReinforcementSide] = useState(null);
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
      setReinforcementSide(side);
    },
    closeReinforcement: () => {
      if (!isSaving) {
        setReinforcementSide(null);
      }
    },
    sendReinforcements: (payload) =>
      runMutation(() =>
        addSimulationBattleReinforcements(simulationId, warId, battleId, {
          ...payload,
          expectedVersion: detail?.battle.version
        })
      ),
    concludeBattle: (role) =>
      runMutation(() =>
        concludeSimulationBattle(simulationId, warId, battleId, { role, expectedVersion: detail?.battle.version })
      )
  };

  return { detail, warForces, isLoading, error, activeTab, reinforcementSide, actionError, isSaving, actions };
}

export default useSimulationBattleDetails;
