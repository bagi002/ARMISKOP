import ArmyAttentionCard from './ArmyAttentionCard';
import ArmyBranchBalanceBar from './ArmyBranchBalanceBar';
import ArmyCategoryLedger from './ArmyCategoryLedger';
import ArmyProcurementSummaryCard from './ArmyProcurementSummaryCard';
import ArmyReadinessCard from './ArmyReadinessCard';
import ArmyTurnCostsCard from './ArmyTurnCostsCard';
import ArmyUnitsTable from './ArmyUnitsTable';
import ArmyVitals from './ArmyVitals';

// Pregled na Komandnom stolu (REQ-SW-1336): pokazatelji u jednoj traci, lijevo naoružanje sa manjkom i sve jedinice,
// desno odluke pa spremnost, troškovi i nabavke. Stranica nema svoj skrol; pomjeraju se lista jedinica i desna kolona.
function ArmyOverviewDesk({ army, simulation, commandCenter, armyContracts, categories, branchBalance, units, shortage, unitCount, onOpenView, onOpenUnit, onOpenCategory, isSaving, onModernize, onRetire, onRefill, resolveOrderLink }) {
  return (
    <div className="ks-army-brief">
      <ArmyVitals desk army={army} commandCenter={commandCenter} categories={categories} onOpenView={onOpenView} />
      <ArmyBranchBalanceBar balance={branchBalance} />
      <div className="ks-army-brief-grid">
        <div className="ks-army-brief-column">
          <ArmyCategoryLedger categories={categories} shortage={shortage} unitCount={unitCount} isSaving={isSaving} onOpenCategory={onOpenCategory} onRefill={onRefill} />
          <ArmyUnitsTable units={units} onOpenUnit={onOpenUnit} onOpenStructure={() => onOpenView('structure')} />
        </div>
        <div className="ks-army-brief-column is-side">
          <ArmyAttentionCard desk army={army} shortage={shortage} resolveOrderLink={resolveOrderLink} onOpenCategory={onOpenCategory} currentYear={simulation?.currentYear ?? simulation?.startYear} onOpenView={onOpenView}
            isSaving={isSaving} onModernize={onModernize} onRetire={onRetire} />
          <ArmyReadinessCard upkeep={army.upkeep} />
          <ArmyTurnCostsCard army={army} />
          <ArmyProcurementSummaryCard simulation={simulation} armyContracts={armyContracts} onOpen={() => onOpenView('procurement')} />
        </div>
      </div>
    </div>
  );
}

export default ArmyOverviewDesk;
