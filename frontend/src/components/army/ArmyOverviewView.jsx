import { useMemo } from 'react';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { buildBranchBalance, buildCategorySummary, buildUnitRanking } from '../../utils/armyPageViewsUi';
import { buildIncomingPointsByCategory } from '../../utils/armyPlannedWeaponsUi';
import ArmyCategoryCards from './ArmyCategoryCards';
import ArmyProcurementSummaryCard from './ArmyProcurementSummaryCard';
import ArmyReadinessCard from './ArmyReadinessCard';
import ArmyTurnCostsCard from './ArmyTurnCostsCard';
import ArmyUnitsCard from './ArmyUnitsCard';
import ArmyUnitShortageCard from './ArmyUnitShortageCard';
import ArmyAttentionCard from './ArmyAttentionCard';
import ArmyVitals from './ArmyVitals';
import ArmyOverviewDesk from './ArmyOverviewDesk';
import { buildUnitShortage } from '../../utils/armyUnitShortageUi';

// Pod-kartica "Pregled": pokazatelji (REQ-SW-482), kategorije, spremnost, jedinice i nabavke (REQ-SW-271).
function ArmyOverviewView({ desk, army, simulation, commandCenter, armyContracts, incomingByNode, onOpenView, isSaving, onModernize, onRetire, onRefillNode, resolveOrderLink }) {
  const incomingPoints = useMemo(() => buildIncomingPointsByCategory(armyContracts?.contracts), [armyContracts?.contracts]);
  const categories = useMemo(() => buildCategorySummary(army, incomingByNode.get(ARMY_ROOT_NODE_ID), incomingPoints), [army, incomingByNode, incomingPoints]);
  const branchBalance = useMemo(() => buildBranchBalance(categories), [categories]);
  const units = useMemo(() => buildUnitRanking(commandCenter.index), [commandCenter.index]);
  const shortage = useMemo(() => buildUnitShortage(army, incomingByNode.get(ARMY_ROOT_NODE_ID)), [army, incomingByNode]);
  const unitCount = units.filter((unit) => unit.type === 'unit' && !unit.isDefault).length;

  const openCategory = (label) => onOpenView('weapons', { cat: label, node: ARMY_ROOT_NODE_ID });
  const openUnit = (unitId) => onOpenView('weapons', { node: unitId });

  if (desk) {
    return <ArmyOverviewDesk {...{ army, simulation, commandCenter, armyContracts, categories, branchBalance, units, shortage, unitCount, onOpenView, isSaving, onModernize, onRetire, resolveOrderLink }}
      onOpenUnit={openUnit} onOpenCategory={openCategory} onRefill={onRefillNode ? () => onRefillNode(commandCenter.rootNode) : undefined} />;
  }
  return (
    <div className="army-overview">
      <ArmyVitals army={army} commandCenter={commandCenter} categories={categories} onOpenView={onOpenView} />
      <ArmyAttentionCard army={army} currentYear={simulation?.currentYear ?? simulation?.startYear} onOpenView={onOpenView}
        isSaving={isSaving} onModernize={onModernize} onRetire={onRetire} />
      <ArmyCategoryCards categories={categories} onOpenCategory={openCategory} />
      <ArmyUnitShortageCard rows={shortage} unitCount={unitCount} onOpenCategory={openCategory} />
      <div className="army-overview-row">
        <ArmyReadinessCard upkeep={army.upkeep} />
        <div className="army-overview-side">
          <ArmyTurnCostsCard army={army} />
          <ArmyUnitsCard units={units} onOpenUnit={openUnit} onOpenStructure={() => onOpenView('structure')} />
          <ArmyProcurementSummaryCard simulation={simulation} armyContracts={armyContracts} onOpen={() => onOpenView('procurement')} />
        </div>
      </div>
    </div>
  );
}

export default ArmyOverviewView;
