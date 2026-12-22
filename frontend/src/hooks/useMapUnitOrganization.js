import { useEffect, useMemo, useState } from 'react';
import { postArmyGroupBatch } from '../api/armyGroupBatchApi';
import { fetchSimulationMap } from '../api/simulationMapApi';
import { fetchSimulationArmyById } from '../api/simulationsApi';
import { buildArmyStructureIndex } from '../utils/armyCommandCenterUi';
import { resolveSelectionRoots } from '../utils/armyFormationBoardUi';
import { listMoveTargets, toParentId } from '../utils/armyFormationMoveUi';
import { createPositions } from '../utils/armyFormationPositionsUi';
import { describeGroupBatch } from '../utils/armyGroupBatchUi';

// Sastav izbora sa glavne mape (REQ-SW-1363). Vojska se učitava tek kada igrač otvori odjeljak, jer mapa nema cijelo stablo.
function useMapUnitOrganization({ simulationId, armyId, units, isOpen }) {
  const [army, setArmy] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!isOpen) return undefined;
    let isCurrent = true;
    setArmy(null);
    setError('');
    fetchSimulationArmyById(simulationId, armyId)
      .then((result) => { if (isCurrent) setArmy(result); })
      .catch((loadError) => { if (isCurrent) setError(loadError.message); });
    return () => { isCurrent = false; };
  }, [simulationId, armyId, isOpen]);

  const index = useMemo(() => buildArmyStructureIndex(army?.groups ?? []), [army]);
  const roots = useMemo(() => resolveSelectionRoots(index, units.selectedIds), [index, units.selectedIds]);
  const targets = useMemo(() => (roots.length ? listMoveTargets(index, roots, createPositions(units.map)) : []), [index, roots, units.map]);

  // Mapa se osvježava poslije izmjene, jer novi sastav mijenja oznake, nazive i zone formacija.
  const run = (payload) => units.runTask(async () => {
    const updated = await postArmyGroupBatch(simulationId, armyId, payload);
    setArmy(updated);
    const record = await fetchSimulationMap(simulationId);
    return { units: record.units, notice: describeGroupBatch(payload)(army, updated) };
  });
  const move = (targetId) => run({ action: 'move', moves: roots.map((groupId) => ({ groupId, parentGroupId: toParentId(targetId) })) });
  const create = () => run({ action: 'createFormation', groupIds: roots });
  return { isLoading: isOpen && !army && !error, error, roots, targets, move, create };
}

export default useMapUnitOrganization;
