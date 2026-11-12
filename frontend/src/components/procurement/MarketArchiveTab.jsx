import SimulationMarketWithdrawnTable from '../SimulationMarketWithdrawnTable';
import WithdrawnProductsTable from './WithdrawnProductsTable';

// Kartica „Povuceno naoruzanje“: povuceni proizvodi kompanija i stari katalog marketa pre reforme (REQ-SW-160, REQ-SW-222).
function MarketArchiveTab({ withdrawn, timeline, legacyWeapons }) {
  return (
    <>
      <section className="panel-card">
        <div className="market-history-header">
          <h2>Povuceno naoruzanje</h2>
          <p className="muted-text">Ukupno: {withdrawn.length} · od poslednjeg povlacenja</p>
        </div>
        <WithdrawnProductsTable products={withdrawn} timeline={timeline} />
      </section>
      <section className="panel-card market-history-card">
        <div className="market-history-header">
          <h2>Stari katalog marketa (pre kompanija)</h2>
          <p className="muted-text">Ukupno: {legacyWeapons.length}</p>
        </div>
        <SimulationMarketWithdrawnTable weapons={legacyWeapons} />
      </section>
    </>
  );
}

export default MarketArchiveTab;
