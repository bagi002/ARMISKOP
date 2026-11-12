import { useMemo } from 'react';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { buildCategorySummary, buildUnitRanking } from '../../utils/armyPageViewsUi';
import ArmyCategoryCards from './ArmyCategoryCards';
import ArmyProcurementSummaryCard from './ArmyProcurementSummaryCard';
import ArmyReadinessCard from './ArmyReadinessCard';
import ArmyUnitsCard from './ArmyUnitsCard';
import ArmyUnitShortageCard from './ArmyUnitShortageCard';
import { buildUnitShortage } from '../../utils/armyUnitShortageUi';

// Pod-kartica "Pregled": kategorije, spremnost, jedinice i nabavke na jednom ekranu (REQ-SW-271).
function ArmyOverviewView({ army, simulation, commandCenter, armyContracts, incomingByNode, onOpenView }) {
  const categories = useMemo(() => buildCategorySummary(army, incomingByNode.get(ARMY_ROOT_NODE_ID)), [army, incomingByNode]);
  const units = useMemo(() => buildUnitRanking(commandCenter.index), [commandCenter.index]);
  const shortage = useMemo(() => buildUnitShortage(army, incomingByNode.get(ARMY_ROOT_NODE_ID)), [army, incomingByNode]);
  const unitCount = units.filter((unit) => unit.type === 'unit' && !unit.isDefault).length;

  const openCategory = (label) => {
    commandCenter.selectNode(ARMY_ROOT_NODE_ID);
    onOpenView('weapons', { cat: label });
  };
  const openUnit = (unitId) => {
    commandCenter.selectNode(unitId);
    onOpenView('weapons');
  };

  return (
    <div className="army-overview">
      <ArmyCategoryCards categories={categories} onOpenCategory={openCategory} />
      <ArmyUnitShortageCard rows={shortage} unitCount={unitCount} onOpenCategory={openCategory} />
      <div className="army-overview-row">
        <ArmyReadinessCard upkeep={army.upkeep} />
        <div className="army-overview-side">
          <ArmyUnitsCard units={units} onOpenUnit={openUnit} onOpenStructure={() => onOpenView('structure')} />
          <ArmyProcurementSummaryCard simulation={simulation} armyContracts={armyContracts} onOpen={() => onOpenView('procurement')} />
        </div>
      </div>
    </div>
  );
}

export default ArmyOverviewView;
