import { useEffect } from 'react';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

const EMPTY = [];

// Događaji države za grafikon razvoja (REQ-SW-1424). Greška nije kritična: grafikon tada nema oznake.
function useStateMilestones(simulationId, stateId, refreshKey) {
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.milestones(simulationId, stateId));
  useEffect(() => {
    let isActive = true;
    loadRecord().then((data) => isActive && setRecord(data)).catch(() => {});
    return () => { isActive = false; };
  }, [loadRecord, refreshKey, setRecord]);
  return record ?? EMPTY;
}

export default useStateMilestones;
