import { useEffect, useState } from 'react';
import { fetchSimulationMap } from '../api/simulationMapApi';
import { fetchSimulationWars } from '../api/simulationWarsApi';
import { fetchStateRelations } from '../api/simulationDiplomacyApi';
import { readSharedRecord, writeSharedRecord } from '../utils/simulationSharedCache';

// Podaci Pregleda "Moje drzave" (REQ-SW-622, REQ-SW-1405): mapa (dijeljena), ratovi i odnosi.
// Greska jednog dijela ne rusi Pregled (karta tada pokazuje da podatak nije dostupan).
function useStateOverviewData(simulationId, stateId, refreshKey) {
  const [data, setData] = useState(() => ({
    map: readSharedRecord('map', simulationId) ?? undefined,
    wars: undefined,
    relations: undefined
  }));
  useEffect(() => {
    let isActive = true;
    const settle = (key) => (value) => isActive && setData((current) => ({ ...current, [key]: value }));
    const cachedMap = readSharedRecord('map', simulationId);
    if (cachedMap) {
      settle('map')(cachedMap);
    } else {
      fetchSimulationMap(simulationId)
        .then((record) => {
          writeSharedRecord('map', simulationId, record);
          settle('map')(record);
        })
        .catch(() => settle('map')(null));
    }
    fetchSimulationWars(simulationId).then(settle('wars')).catch(() => settle('wars')(null));
    fetchStateRelations(simulationId, stateId).then(settle('relations')).catch(() => settle('relations')(null));
    return () => {
      isActive = false;
    };
  }, [simulationId, stateId, refreshKey]);
  return data;
}

export default useStateOverviewData;
