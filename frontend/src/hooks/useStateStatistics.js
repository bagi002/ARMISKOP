import { useEffect, useState } from 'react';
import { fetchSimulationStatistics } from '../api/simulationStatisticsApi';

// Serije statistike za trendove "Moje drzave" (REQ-SW-621). Greska nije kriticna: zaglavlje tada nema trend.
function useStateStatistics(simulationId, refreshKey) {
  const [statistics, setStatistics] = useState(null);
  useEffect(() => {
    let isActive = true;
    fetchSimulationStatistics(simulationId)
      .then((data) => isActive && setStatistics(data))
      .catch(() => isActive && setStatistics(null));
    return () => {
      isActive = false;
    };
  }, [simulationId, refreshKey]);
  return statistics;
}

export default useStateStatistics;
