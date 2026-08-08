import { useCallback, useEffect, useState } from 'react';
import { fetchSimulationWeaponModernizationPresets } from '../api/armyStructureApi';

function useWeaponModernizationPresets(simulationId) {
  const [modernizationPresets, setModernizationPresets] = useState([]);

  const loadModernizationPresets = useCallback(async () => {
    if (!simulationId) {
      setModernizationPresets([]);
      return;
    }

    try {
      const presets = await fetchSimulationWeaponModernizationPresets(simulationId);
      setModernizationPresets(Array.isArray(presets) ? presets : []);
    } catch (_loadError) {
      // Predlozi modernizacije su pomocna funkcionalnost; greska ucitavanja ne sme blokirati rad sa vojskom.
    }
  }, [simulationId]);

  useEffect(() => {
    loadModernizationPresets();
  }, [loadModernizationPresets]);

  return { modernizationPresets, refreshModernizationPresets: loadModernizationPresets };
}

export default useWeaponModernizationPresets;
