import { useMemo } from 'react';
import { ARMY_ROOT_NODE_ID } from '../utils/armyCommandCenterUi';
import { buildCategorySummary } from '../utils/armyPageViewsUi';
import { buildIncomingPointsByCategory } from '../utils/armyPlannedWeaponsUi';
import { buildUnitShortage } from '../utils/armyUnitShortageUi';

// Kategorije cijele vojske sa poenima i udjelima i manjak u jedinicama; isti račun za Pregled i Naoružanje (REQ-SW-1335, REQ-SW-1421).
function useArmyCategorySummary(army, armyContracts, incomingByNode) {
  const incoming = incomingByNode.get(ARMY_ROOT_NODE_ID);
  const contracts = armyContracts?.contracts;
  const categories = useMemo(() => buildCategorySummary(army, incoming, buildIncomingPointsByCategory(contracts)), [army, incoming, contracts]);
  const shortage = useMemo(() => buildUnitShortage(army, incoming), [army, incoming]);
  return { categories, shortage };
}

export default useArmyCategorySummary;
