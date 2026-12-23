import { useEffect, useState } from 'react';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Serije statistike za trendove "Moje drzave" (REQ-SW-621). Greska nije kriticna: zaglavlje tada nema trend.
function useStateStatistics(simulationId, refreshKey) {
  const { record: statistics, setRecord: setStatistics, loadRecord } = useScreenRecord(screenRecords.statistics(simulationId));
  useEffect(() => {
    let isActive = true;
    loadRecord()
      .then((data) => isActive && setStatistics(data))
      .catch(() => isActive && setStatistics(null));
    return () => {
      isActive = false;
    };
  }, [loadRecord, refreshKey, setStatistics]);
  return statistics;
}

export default useStateStatistics;
