import { useCallback, useEffect, useState } from 'react';
import {
  addGeneralGoal, deleteGeneralGoal, fetchGeneral, moveGeneralGoal, updateGeneralGoal
} from '../api/simulationGeneralApi';
import { saveMandateOption, saveMandateOptions } from '../api/simulationGovernmentApi';

// Kartica General (REQ-SW-401, REQ-SW-1373): zapis generala; izmjene ciljeva vracaju svjez zapis, opcije se cuvaju preko mandata.
function useArmyGeneral(simulationId, armyId) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecord(await fetchGeneral(simulationId, armyId));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, armyId]);

  useEffect(() => {
    load();
  }, [load]);

  const apply = async (action, { reload = false } = {}) => {
    setBusy(true);
    try {
      const result = await action();
      if (reload) await load(); else setRecord(result);
      setError('');
      return true;
    } catch (actionError) {
      setError(actionError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveOption = (optionKey, patch) => apply(
    () => saveMandateOption(simulationId, record.stateId, record.post, optionKey, patch),
    { reload: true }
  );

  return {
    record,
    error,
    busy,
    reload: load,
    toggleOption: (optionKey, enabled) => saveOption(optionKey, { enabled }),
    applyOptions: (options) => apply(() => saveMandateOptions(simulationId, record.stateId, record.post, options), { reload: true }),
    saveParams: (optionKey, params) => saveOption(optionKey, { params }),
    addGoal: (goal) => apply(() => addGeneralGoal(simulationId, armyId, goal)),
    updateGoal: (goalId, params) => apply(() => updateGeneralGoal(simulationId, armyId, goalId, params)),
    moveGoal: (goalId, direction) => apply(() => moveGeneralGoal(simulationId, armyId, goalId, direction)),
    deleteGoal: (goalId) => apply(() => deleteGeneralGoal(simulationId, armyId, goalId))
  };
}

export default useArmyGeneral;
