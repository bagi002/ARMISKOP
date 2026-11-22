import { useEffect, useState } from 'react';
import { fetchSimulationMap } from '../api/simulationMapApi';
import { fetchSimulationWars } from '../api/simulationWarsApi';
import { fetchStateRelations } from '../api/simulationDiplomacyApi';

// Podaci Pregleda "Moje drzave" (REQ-SW-622): mapa (mini mapa), ratovi i odnosi. Svaki dio se ucitava nezavisno;
// greska jednog dijela ne rusi Pregled (karta tada pokazuje da podatak nije dostupan).
function useStateOverviewData(simulationId, stateId, refreshKey) {
  const [data, setData] = useState({ map: undefined, wars: undefined, relations: undefined });
  useEffect(() => {
    let isActive = true;
    const settle = (key) => (value) => isActive && setData((current) => ({ ...current, [key]: value }));
    fetchSimulationMap(simulationId).then(settle('map')).catch(() => settle('map')(null));
    fetchSimulationWars(simulationId).then(settle('wars')).catch(() => settle('wars')(null));
    fetchStateRelations(simulationId, stateId).then(settle('relations')).catch(() => settle('relations')(null));
    return () => {
      isActive = false;
    };
  }, [simulationId, stateId, refreshKey]);
  return data;
}

export default useStateOverviewData;
