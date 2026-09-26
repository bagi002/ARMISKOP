import { useEffect, useState } from 'react';
import { fetchSimulationMap } from '../api/simulationMapApi';

// Ucitava mapu simulacije; status 'none' znaci da simulacija nema mapu.
function useSimulationMapRecord(simulationId) {
  const [state, setState] = useState({ status: 'loading', record: null, error: '' });

  useEffect(() => {
    let isActive = true;
    setState({ status: 'loading', record: null, error: '' });
    fetchSimulationMap(simulationId)
      .then((record) => isActive && setState({ status: record.map ? 'ready' : 'none', record, error: '' }))
      .catch((error) => isActive && setState({ status: 'error', record: null, error: error.message }));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  return state;
}

export default useSimulationMapRecord;
