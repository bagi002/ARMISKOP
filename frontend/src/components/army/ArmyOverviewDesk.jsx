import { DataTable, GamePanel } from '../ui';
import { formatRoundedNumber } from '../../utils/displayNumber';
import ArmyAttentionCard from './ArmyAttentionCard';
import ArmyProcurementSummaryCard from './ArmyProcurementSummaryCard';
import ArmyReadinessCard from './ArmyReadinessCard';
import ArmyTurnCostsCard from './ArmyTurnCostsCard';
import ArmyUnitsCard from './ArmyUnitsCard';
import ArmyUnitShortageCard from './ArmyUnitShortageCard';
import ArmyVitals from './ArmyVitals';

const categoryColumns = [
  { key: 'label', label: 'Kategorija', rowHeader: true },
  { key: 'quantity', label: 'Komada', numeric: true, render: ({ quantity }) => formatRoundedNumber(quantity) },
  { key: 'points', label: 'Poeni', numeric: true, render: ({ points }) => formatRoundedNumber(points) },
  { key: 'share', label: 'Udio', numeric: true, render: ({ share }) => `${formatRoundedNumber(share)}%` },
  { key: 'typeCount', label: 'Tipova', numeric: true },
  { key: 'incoming', label: 'Na putu', numeric: true, render: ({ incoming }) => incoming > 0 ? <strong className="positive">+{formatRoundedNumber(incoming)}</strong> : '—' }
];

function ArmyOverviewDesk({ army, simulation, commandCenter, armyContracts, categories, units, shortage, unitCount, onOpenView, onOpenUnit, onOpenCategory, isSaving, onModernize, onRetire }) {
  return (
    <div className="ks-army-brief">
      <ArmyVitals desk army={army} commandCenter={commandCenter} categories={categories} onOpenView={onOpenView} />
      <div className="ks-army-brief-grid">
        <div className="ks-army-brief-column">
          <ArmyAttentionCard desk army={army} currentYear={simulation?.currentYear ?? simulation?.startYear} onOpenView={onOpenView}
            isSaving={isSaving} onModernize={onModernize} onRetire={onRetire} />
          <ArmyUnitShortageCard rows={shortage} unitCount={unitCount} onOpenCategory={onOpenCategory} />
          <ArmyUnitsCard units={units} onOpenUnit={onOpenUnit} onOpenStructure={() => onOpenView('structure')} />
        </div>
        <div className="ks-army-brief-column">
          <GamePanel className="ks-army-category-ledger" aria-label="Naoružanje po kategorijama">
            <header className="army-card-head"><h2>Naoružanje po kategorijama</h2></header>
            <DataTable label="Naoružanje po kategorijama" columns={categoryColumns} rows={categories} rowKey="key"
              onSelect={({ label }) => onOpenCategory(label)} />
          </GamePanel>
          <ArmyReadinessCard upkeep={army.upkeep} />
          <ArmyTurnCostsCard army={army} />
          <ArmyProcurementSummaryCard simulation={simulation} armyContracts={armyContracts} onOpen={() => onOpenView('procurement')} />
        </div>
      </div>
    </div>
  );
}

export default ArmyOverviewDesk;
