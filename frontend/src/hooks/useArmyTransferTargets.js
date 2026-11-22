import { useEffect, useMemo, useState } from 'react';
import { fetchSimulationArmyById } from '../api/simulationsApi';

const EMPTY_GROUPS = [];

function useArmyTransferTargets(simulationId, simulation, sourceArmyId, isOpen) {
  const [targetArmyId, setTargetArmyId] = useState('');
  const [targetArmy, setTargetArmy] = useState(null);
  const [isLoadingTargetArmy, setIsLoadingTargetArmy] = useState(false);
  const [loadError, setLoadError] = useState('');

  const targetArmyOptions = useMemo(
    () => (simulation?.armies ?? []).filter((army) => Number(army.id) !== Number(sourceArmyId)),
    [simulation?.armies, sourceArmyId]
  );

  useEffect(() => {
    if (isOpen) {
      return;
    }

    setTargetArmyId('');
    setTargetArmy(null);
    setLoadError('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !targetArmyId) {
      setTargetArmy(null);
      return undefined;
    }

    let isActive = true;
    setIsLoadingTargetArmy(true);
    setLoadError('');

    async function loadTargetArmy() {
      try {
        const loadedArmy = await fetchSimulationArmyById(simulationId, targetArmyId);

        if (isActive) {
          setTargetArmy(loadedArmy);
        }
      } catch (targetArmyError) {
        if (isActive) {
          setTargetArmy(null);
          setLoadError(targetArmyError.message);
        }
      } finally {
        if (isActive) {
          setIsLoadingTargetArmy(false);
        }
      }
    }

    loadTargetArmy();

    return () => {
      isActive = false;
    };
  }, [isOpen, simulationId, targetArmyId]);

  return {
    isLoadingTargetArmy,
    loadError,
    setTargetArmyId,
    targetArmy,
    targetArmyGroups: targetArmy?.groups ?? EMPTY_GROUPS,
    targetArmyId,
    targetArmyOptions
  };
}

export default useArmyTransferTargets;
