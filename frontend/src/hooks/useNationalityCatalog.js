import { useEffect, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';

// Katalog nacionalnosti partije za forme koje nemaju zapis simulacije (REQ-SW-641).
function useNationalityCatalog(simulationId) {
  const [catalog, setCatalog] = useState({ nationalities: [], error: '' });
  useEffect(() => {
    let active = true;
    fetchSimulationById(simulationId)
      .then((simulation) => active && setCatalog({ nationalities: simulation.nationalities ?? [], error: '' }))
      .catch((error) => active && setCatalog({ nationalities: [], error: error.message }));
    return () => {
      active = false;
    };
  }, [simulationId]);
  return catalog;
}

export default useNationalityCatalog;
