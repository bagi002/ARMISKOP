import { useEffect, useState } from 'react';
import { fetchIndustryStatistics } from '../api/simulationStatisticsApi';

// Istorija marketa i kompanija po zavrsenim potezima (REQ-SW-182); ucitava se kada se kartica otvori.
function useIndustryStatistics(simulationId) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;
    setError('');
    fetchIndustryStatistics(simulationId)
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  return { record, error, isLoading: !record && !error };
}

export default useIndustryStatistics;
