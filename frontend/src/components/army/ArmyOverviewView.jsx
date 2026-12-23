import { useMemo } from 'react';
import useArmyCategorySummary from '../../hooks/useArmyCategorySummary';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { buildBranchBalance, buildUnitRanking } from '../../utils/armyPageViewsUi';
import ArmyCategoryCards from './ArmyCategoryCards';
import ArmyProcurementSummaryCard from './ArmyProcurementSummaryCard';
import ArmyReadinessCard from './ArmyReadinessCard';
import ArmyTurnCostsCard from './ArmyTurnCostsCard';
import ArmyUnitsCard from './ArmyUnitsCard';
import ArmyUnitShortageCard from './ArmyUnitShortageCard';
import ArmyAttentionCard from './ArmyAttentionCard';
import ArmyVitals from './ArmyVitals';
import ArmyOverviewDesk from './ArmyOverviewDesk';

// Pod-kartica "Pregled": pokazatelji (REQ-SW-482), kategorije, spremnost, jedinice i nabavke (REQ-SW-271).
function ArmyOverviewView({ desk, army, simulation, commandCenter, armyContracts, incomingByNode, onOpenView, isSaving, onModernize, onRetire, onRefillNode, resolveOrderLink }) {
  const { categories, shortage } = useArmyCategorySummary(army, armyContracts, incomingByNode);
  const branchBalance = useMemo(() => buildBranchBalance(categories), [categories]);
  const units = useMemo(() => buildUnitRanking(commandCenter.index), [commandCenter.index]);
  const unitCount = units.filter((unit) => unit.type === 'unit' && !unit.isDefault).length;

  const openCategory = (label) => onOpenView('weapons', { cat: label, node: ARMY_ROOT_NODE_ID });

  if (desk) {
    return <ArmyOverviewDesk {...{ army, simulation, branchBalance, shortage, onOpenView, isSaving, onModernize, onRetire, resolveOrderLink }}
      onOpenCategory={openCategory} onRefill={onRefillNode ? () => onRefillNode(commandCenter.rootNode) : undefined} />;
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
          <ArmyUnitsCard units={units} onOpenUnit={(unitId) => onOpenView('weapons', { node: unitId })} onOpenStructure={() => onOpenView('structure')} />
          <ArmyProcurementSummaryCard simulation={simulation} armyContracts={armyContracts} onOpen={() => onOpenView('procurement')} />
        </div>
      </div>
    </div>
  );
}

export default ArmyOverviewView;
