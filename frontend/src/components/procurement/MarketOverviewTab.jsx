import { SIGNAL_LABELS, formatPercent, formatSignedPercent } from '../../utils/procurementUi';
import MarketActivityPanels from './MarketActivityPanels';
import MarketCategoryTable from './MarketCategoryTable';

// Kartica „Pregled trzista“: javni podaci koje vide sve kompanije i GM (REQ-SW-171).
function MarketOverviewTab({ overview }) {
  if (!overview) return <section className="panel-card"><p className="muted-text">Pregled trzista nije ucitan.</p></section>;
  const signals = overview.signals ?? {};

  return (
    <>
      <section className="panel-card">
        <div className="market-history-header">
          <h2>Trziste po kategorijama</h2>
          <p className="muted-text">
            {SIGNAL_LABELS.war}: {formatPercent(signals.war, 0)} drzava u ratu · {SIGNAL_LABELS.budget}: {formatSignedPercent(signals.budget)} promena prihoda
          </p>
        </div>
        <MarketCategoryTable categories={overview.categories} closedShare={signals.closedShare} />
      </section>
      <MarketActivityPanels overview={overview} />
    </>
  );
}

export default MarketOverviewTab;
