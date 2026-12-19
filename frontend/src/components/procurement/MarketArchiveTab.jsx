import SimulationMarketWithdrawnTable from '../SimulationMarketWithdrawnTable';
import { GamePanel } from '../ui';
import WithdrawnProductsTable from './WithdrawnProductsTable';

// Kartica „Povuceno naoruzanje“: povuceni proizvodi kompanija i stari katalog marketa pre reforme (REQ-SW-160, REQ-SW-222).
function MarketArchiveTab({ withdrawn, timeline, legacyWeapons }) {
  return (
    <div className="procurement-stack">
      <GamePanel title="Povučeno naoružanje">
        <p className="ui-muted">Ukupno: {withdrawn.length} · od posljednjeg povlačenja</p>
        <WithdrawnProductsTable products={withdrawn} timeline={timeline} />
      </GamePanel>
      <GamePanel title="Stari katalog marketa (prije kompanija)">
        <p className="ui-muted">Ukupno: {legacyWeapons.length}</p>
        <SimulationMarketWithdrawnTable weapons={legacyWeapons} />
      </GamePanel>
    </div>
  );
}

export default MarketArchiveTab;
