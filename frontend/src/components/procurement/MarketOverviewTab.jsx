import { SIGNAL_LABELS, formatInteger, formatPercent, formatSignedPercent } from '../../utils/procurementUi';
import { EmptyState, GamePanel } from '../ui';
import MarketActivityPanels from './MarketActivityPanels';
import MarketCategoryTable from './MarketCategoryTable';

const sumOrdered = (categories, key) => (categories ?? []).reduce((sum, stats) => sum + (stats[key]?.quantity ?? 0), 0);

// Kartica „Pregled trzista“: javni podaci koje vide sve kompanije i GM (REQ-SW-171), uz ukupno naruceno (REQ-SW-800).
function MarketOverviewTab({ overview }) {
  if (!overview) return <EmptyState title="Pregled tržišta nije učitan" message="Osvjezi stranicu ili probaj ponovo za koji trenutak." />;
  const signals = overview.signals ?? {};
  const orderedFor = overview.orderedFor ?? null;

  return (
    <div className="procurement-stack">
      <GamePanel title="Tržište po kategorijama">
        <p className="ui-muted">
          {SIGNAL_LABELS.war}: {formatPercent(signals.war, 0)} država u ratu · {SIGNAL_LABELS.budget}: {formatSignedPercent(signals.budget)} promjena prihoda
        </p>
        <p className="ui-muted">
          Naručeno, a još neisporučeno: {formatInteger(sumOrdered(overview.categories, 'orderedMarket'))} kom na cijelom tržištu
          {orderedFor ? ` · ${orderedFor.name}: ${formatInteger(sumOrdered(overview.categories, 'orderedState'))} kom` : ''}
        </p>
        <MarketCategoryTable categories={overview.categories} closedShare={signals.closedShare} orderedFor={orderedFor} />
      </GamePanel>
      <MarketActivityPanels overview={overview} />
    </div>
  );
}

export default MarketOverviewTab;
