import { ErrorState, GamePanel, GameTabs } from './ui';
import { toGameTabs } from '../utils/dossierUi';
import { gameTabIds } from '../utils/uiKit';
import ContractRequestModal from './procurement/ContractRequestModal';
import MarketArchiveTab from './procurement/MarketArchiveTab';
import MarketCommandHead from './procurement/MarketCommandHead';
import MarketNegotiationsTab from './procurement/MarketNegotiationsTab';
import MarketOffersTab from './procurement/MarketOffersTab';
import MarketOverviewTab from './procurement/MarketOverviewTab';
import MarketStatisticsTab from './procurement/MarketStatisticsTab';
import MarketTendersTab from './procurement/MarketTendersTab';

const TAB_GROUP = 'market';

// Market ugovora: svaka kupovina je ugovor sa jednom kompanijom, i kada je roba na stanju (REQ-SW-160..162, REQ-SW-171).
// Varijanta Štab (REQ-SW-1050): zaglavlje sa kupcem, tabovi (GameTabs) iznad jednog glavnog panela; osvježavanje
// koje ne uspije ostavlja prikaz i nudi "Pokušaj ponovo".
function SimulationMarketView({
  simulationId, simulation, market, buyers, buyerStateId, activeTab: requestedTab, modal,
  onBuyerChange, onTabChange, onRequestOffer, onOpenNegotiation, onCloseModal, onChanged
}) {
  const { offersData, overview } = market;
  // Ponude sa tendera se biraju na kartici Tenderi, ne pregovaraju se pojedinacno (REQ-SW-292).
  const negotiations = market.negotiations.filter((negotiation) => negotiation.origin !== 'tender');
  const timeline = offersData.timeline;
  const openNegotiations = negotiations.filter((negotiation) => negotiation.status === 'offered').length;
  const tabs = [
    { key: 'offers', label: 'Ponude', count: offersData.offers.length },
    { key: 'negotiations', label: 'Pregovori', count: openNegotiations },
    { key: 'tenders', label: 'Tenderi' },
    { key: 'overview', label: 'Pregled' },
    { key: 'statistics', label: 'Statistika' },
    { key: 'archive', label: 'Arhiva', count: overview?.withdrawn?.length }
  ];
  // Ugovori su na stranici vojske (REQ-SW-180); stari ?tab=contracts otvara Ponude.
  const activeTab = tabs.some((tab) => tab.key === requestedTab) ? requestedTab : 'offers';
  const { tabId, panelId } = gameTabIds(TAB_GROUP, activeTab);

  return (
    <div className="market-command-page" data-tour="page-market">
      <MarketCommandHead simulationId={simulationId} buyers={buyers} buyerStateId={buyerStateId} buyer={offersData.buyer}
        openNegotiations={openNegotiations} onBuyerChange={onBuyerChange} onOpenNegotiations={() => onTabChange('negotiations')} />
      {market.error ? (
        <ErrorState compact title="Market nije osvježen" message={market.error} onRetry={market.reload} isRetrying={market.isLoading} />
      ) : null}
      <div className="dossier-tabs">
        <GameTabs tabs={toGameTabs(tabs)} activeKey={activeTab} onChange={onTabChange} label="Kartice marketa" groupId={TAB_GROUP} />
      </div>

      <GamePanel main className="market-command-panel" role="tabpanel" id={panelId} aria-labelledby={tabId}>
        {activeTab === 'offers' ? (
          <MarketOffersTab offers={offersData.offers} timeline={timeline} companies={offersData.companies} canRequest={Boolean(buyerStateId)} onRequest={onRequestOffer} />
        ) : null}
        {activeTab === 'negotiations' ? <MarketNegotiationsTab negotiations={negotiations} timeline={timeline} onOpen={onOpenNegotiation} withFilter /> : null}
        {activeTab === 'tenders' ? (
          <MarketTendersTab simulationId={simulationId} buyerStateId={buyerStateId} armies={simulation?.armies ?? []} timeline={timeline} onChanged={onChanged} />
        ) : null}
        {activeTab === 'overview' ? <MarketOverviewTab overview={overview} /> : null}
        {activeTab === 'statistics' ? <MarketStatisticsTab simulationId={simulationId} /> : null}
        {activeTab === 'archive' ? <MarketArchiveTab withdrawn={overview?.withdrawn ?? []} timeline={overview?.timeline ?? timeline} legacyWeapons={simulation?.withdrawnMarketWeapons ?? []} /> : null}
      </GamePanel>

      <ContractRequestModal
        simulationId={simulationId}
        offer={modal.offer}
        existingNegotiation={modal.negotiation}
        buyerStateId={buyerStateId || modal.negotiation?.stateId}
        armies={simulation?.armies ?? []}
        timeline={timeline}
        onClose={onCloseModal}
        onChanged={onChanged}
      />
    </div>
  );
}

export default SimulationMarketView;
