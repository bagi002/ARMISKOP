import { useEffect, useState } from 'react';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Istorija marketa i kompanija po zavrsenim potezima (REQ-SW-182); ucitava se kada se kartica otvori.
function useIndustryStatistics(simulationId) {
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.industryStatistics(simulationId));
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;
    setError('');
    loadRecord()
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [loadRecord, setRecord]);

  return { record, error, isLoading: !record && !error };
}

export default useIndustryStatistics;
