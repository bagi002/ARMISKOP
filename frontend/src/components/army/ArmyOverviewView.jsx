import { useMemo } from 'react';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { buildBranchBalance, buildCategorySummary } from '../../utils/armyPageViewsUi';
import { buildIncomingPointsByCategory } from '../../utils/armyPlannedWeaponsUi';
import ArmyOverviewDesk from './ArmyOverviewDesk';
import { buildUnitShortage } from '../../utils/armyUnitShortageUi';

// Pod-kartica "Pregled": pokazatelji (REQ-SW-482), kategorije, spremnost, jedinice i nabavke (REQ-SW-271).
function ArmyOverviewView({ army, simulation, commandCenter, armyContracts, incomingByNode, onOpenView, isSaving, onRefillNode, resolveOrderLink }) {
  const incomingPoints = useMemo(() => buildIncomingPointsByCategory(armyContracts?.contracts), [armyContracts?.contracts]);
  const categories = useMemo(() => buildCategorySummary(army, incomingByNode.get(ARMY_ROOT_NODE_ID), incomingPoints), [army, incomingByNode, incomingPoints]);
  const branchBalance = useMemo(() => buildBranchBalance(categories), [categories]);
  const shortage = useMemo(() => buildUnitShortage(army, incomingByNode.get(ARMY_ROOT_NODE_ID)), [army, incomingByNode]);

  const openCategory = (label) => onOpenView('weapons', { cat: label, node: ARMY_ROOT_NODE_ID });

  return <ArmyOverviewDesk {...{ army, simulation, commandCenter, categories, branchBalance, shortage, onOpenView, isSaving, onRefillNode, resolveOrderLink }} onOpenCategory={openCategory} />;
}

export default ArmyOverviewView;
