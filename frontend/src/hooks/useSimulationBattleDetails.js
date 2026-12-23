import { useCallback, useEffect, useState } from 'react';
import {
  concludeSimulationBattle,
  renameSimulationBattle,
  withdrawSimulationBattleUnits
} from '../api/simulationBattlesApi';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Detalj bitke: pojacanja dolaze kretanjem na mapi (REQ-SW-353), ovdje ostaju povlacenje i ime bitke.
function useSimulationBattleDetails(simulationId, warId, battleId) {
  const { record: detail, setRecord: setDetail, loadRecord } = useScreenRecord(screenRecords.battle(simulationId, warId, battleId));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [withdrawalSide, setWithdrawalSide] = useState(null);
  const [actionError, setActionError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      setDetail(await loadRecord());
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setIsLoading(false);
    }
  }, [loadRecord, setDetail]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runMutation = useCallback(
    async (mutation) => {
      setIsSaving(true);
      setActionError('');

      try {
        await mutation();
        setWithdrawalSide(null);
        await loadDetail();
        return true;
      } catch (mutationError) {
        setActionError(mutationError.message);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [loadDetail]
  );

  const actions = {
    reload: loadDetail,
    setActiveTab,
    openWithdrawal: (side) => {
      setActionError('');
      setWithdrawalSide(side);
    },
    closeWithdrawal: () => {
      if (!isSaving) {
        setWithdrawalSide(null);
      }
    },
    withdrawUnits: (payload) =>
      runMutation(() =>
        withdrawSimulationBattleUnits(simulationId, warId, battleId, {
          ...payload,
          expectedVersion: detail?.battle.version
        })
      ),
    renameBattle: (name) => runMutation(() => renameSimulationBattle(simulationId, warId, battleId, name)),
    concludeBattle: (role) =>
      runMutation(() =>
        concludeSimulationBattle(simulationId, warId, battleId, { role, expectedVersion: detail?.battle.version })
      )
  };

  return { detail, isLoading, error, activeTab, withdrawalSide, actionError, isSaving, actions };
}

export default useSimulationBattleDetails;
