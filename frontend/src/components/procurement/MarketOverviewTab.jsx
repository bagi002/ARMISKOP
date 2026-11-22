import { SIGNAL_LABELS, formatPercent, formatSignedPercent } from '../../utils/procurementUi';
import { EmptyState, GamePanel } from '../ui';
import MarketActivityPanels from './MarketActivityPanels';
import MarketCategoryTable from './MarketCategoryTable';

// Kartica „Pregled trzista“: javni podaci koje vide sve kompanije i GM (REQ-SW-171).
function MarketOverviewTab({ overview }) {
  if (!overview) return <EmptyState title="Pregled trzista nije ucitan" message="Osvjezi stranicu ili probaj ponovo za koji trenutak." />;
  const signals = overview.signals ?? {};

  return (
    <div className="procurement-stack">
      <GamePanel title="Trziste po kategorijama">
        <p className="ui-muted">
          {SIGNAL_LABELS.war}: {formatPercent(signals.war, 0)} drzava u ratu · {SIGNAL_LABELS.budget}: {formatSignedPercent(signals.budget)} promena prihoda
        </p>
        <MarketCategoryTable categories={overview.categories} closedShare={signals.closedShare} />
      </GamePanel>
      <MarketActivityPanels overview={overview} />
    </div>
  );
}

export default MarketOverviewTab;
