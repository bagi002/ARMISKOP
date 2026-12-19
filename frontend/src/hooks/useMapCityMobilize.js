import { useEffect, useMemo, useState } from 'react';
import { createSimulationArmyGroup } from '../api/armyStructureApi';
import { fetchSimulationArmyById, fetchSimulationById } from '../api/simulationsApi';
import {
  armyAllowsCity,
  buildMapMobilizePayload,
  describeMobilizeBlock,
  listCommandedArmies
} from '../utils/mapMobilizeUi';

// Ucitava vojske igraca koje smiju mobilisati u izabranom gradu i salje stvaranje bataljona (REQ-SW-1280).
function useMapCityMobilize({ simulationId, cityId, cityOwned, ownsArmy, onMobilized }) {
  const [armies, setArmies] = useState([]);
  const [armyId, setArmyId] = useState('');
  const [isLoading, setLoading] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!simulationId || !cityId || !cityOwned) {
      setArmies([]);
      setArmyId('');
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError('');
    setNotice('');
    fetchSimulationById(simulationId)
      .then(async (simulation) => {
        const commanded = listCommandedArmies(simulation.armies, ownsArmy);
        const details = await Promise.all(commanded.map((army) => fetchSimulationArmyById(simulationId, army.id)));
        if (!active) return;
        const eligible = details.filter((army) => armyAllowsCity(army, cityId));
        setArmies(eligible);
        setArmyId(eligible[0] ? String(eligible[0].id) : '');
        setError(describeMobilizeBlock({ commandedCount: commanded.length, eligibleCount: eligible.length, cityOwned }));
      })
      .catch((loadError) => active && setError(loadError.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [simulationId, cityId, cityOwned, ownsArmy]);

  const selectedArmy = useMemo(() => armies.find((army) => String(army.id) === String(armyId)) ?? null, [armies, armyId]);

  const mobilize = async () => {
    if (!selectedArmy) return;
    setSaving(true);
    setError('');
    try {
      await createSimulationArmyGroup(simulationId, selectedArmy.id, buildMapMobilizePayload(cityId));
      setNotice(`Pješadijski bataljon je mobilisan u ovom gradu (${selectedArmy.name}).`);
      await onMobilized?.();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return { armies, armyId, setArmyId, selectedArmy, isLoading, isSaving, error, notice, mobilize };
}

export default useMapCityMobilize;
