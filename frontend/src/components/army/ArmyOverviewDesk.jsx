import ArmyAttentionCard from './ArmyAttentionCard';
import ArmyCategoryLedger from './ArmyCategoryLedger';
import ArmyProcurementSummaryCard from './ArmyProcurementSummaryCard';
import ArmyReadinessCard from './ArmyReadinessCard';
import ArmyTurnCostsCard from './ArmyTurnCostsCard';
import ArmyUnitsCard from './ArmyUnitsCard';
import ArmyVitals from './ArmyVitals';

function ArmyOverviewDesk({ army, simulation, commandCenter, armyContracts, categories, units, shortage, unitCount, onOpenView, onOpenUnit, onOpenCategory, isSaving, onModernize, onRetire, onRefill }) {
  return (
    <div className="ks-army-brief">
      <ArmyVitals desk army={army} commandCenter={commandCenter} categories={categories} onOpenView={onOpenView} />
      <div className="ks-army-brief-grid">
        <div className="ks-army-brief-column">
          <ArmyAttentionCard desk army={army} currentYear={simulation?.currentYear ?? simulation?.startYear} onOpenView={onOpenView}
            isSaving={isSaving} onModernize={onModernize} onRetire={onRetire} />
          <ArmyUnitsCard units={units} onOpenUnit={onOpenUnit} onOpenStructure={() => onOpenView('structure')} />
        </div>
        <div className="ks-army-brief-column">
          <ArmyCategoryLedger categories={categories} shortage={shortage} unitCount={unitCount} isSaving={isSaving} onOpenCategory={onOpenCategory} onRefill={onRefill} />
          <ArmyReadinessCard upkeep={army.upkeep} />
          <ArmyTurnCostsCard army={army} />
          <ArmyProcurementSummaryCard simulation={simulation} armyContracts={armyContracts} onOpen={() => onOpenView('procurement')} />
        </div>
      </div>
    </div>
  );
}

export default ArmyOverviewDesk;
