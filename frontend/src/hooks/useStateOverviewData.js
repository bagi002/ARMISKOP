import { useEffect, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';
import { readSharedRecord, writeSharedRecord } from '../utils/simulationSharedCache';

// Podaci Pregleda "Moje drzave" (REQ-SW-622, REQ-SW-1405): mapa (dijeljena), ratovi i odnosi.
// Greska jednog dijela ne rusi Pregled (karta tada pokazuje da podatak nije dostupan).
function useStateOverviewData(simulationId, stateId, refreshKey) {
  const [data, setData] = useState(() => ({
    map: readSharedRecord('map', simulationId) ?? readScreenRecord(screenRecords.map(simulationId)) ?? undefined,
    wars: readScreenRecord(screenRecords.wars(simulationId)) ?? undefined,
    relations: readScreenRecord(screenRecords.relations(simulationId, stateId)) ?? undefined
  }));
  useEffect(() => {
    let isActive = true;
    const settle = (key) => (value) => isActive && setData((current) => ({ ...current, [key]: value }));
    const cachedMap = readSharedRecord('map', simulationId);
    if (cachedMap) {
      settle('map')(cachedMap);
    } else {
      loadScreenRecord(screenRecords.map(simulationId), { recent: true })
        .then((record) => {
          writeSharedRecord('map', simulationId, record);
          settle('map')(record);
        })
        .catch(() => settle('map')(null));
    }
    loadScreenRecord(screenRecords.wars(simulationId)).then(settle('wars')).catch(() => settle('wars')(null));
    loadScreenRecord(screenRecords.relations(simulationId, stateId)).then(settle('relations')).catch(() => settle('relations')(null));
    return () => {
      isActive = false;
    };
  }, [simulationId, stateId, refreshKey]);
  return data;
}

export default useStateOverviewData;
