import { EmptyState, ErrorState, GamePanel, GameTabs, LoadingState } from './ui';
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
const NO_OFFERS = Object.freeze([]);
// Kartice sa sopstvenim podacima; ostale prikazuju podatke marketa izabranog kupca.
const OWN_DATA_TABS = ['tenders', 'statistics'];

// Market ugovora: svaka kupovina je ugovor sa jednom kompanijom, i kada je roba na stanju (REQ-SW-160..162, REQ-SW-171).
// Varijanta Štab (REQ-SW-1050): zaglavlje sa kupcem, tabovi (GameTabs) iznad jednog glavnog panela; osvježavanje
// koje ne uspije ostavlja prikaz i nudi "Pokušaj ponovo". Dok se novi kupac učitava, podaci prethodnog se ne vide (REQ-SW-1203).
function SimulationMarketView({
  simulationId, simulation, market, buyers, buyerStateId, activeTab: requestedTab, modal,
  onBuyerChange, onTabChange, onRequestOffer, onOpenNegotiation, onCloseModal, onChanged
}) {
  const { offersData, overview, timeline, companies } = market;
  // Ponude sa tendera se biraju na kartici Tenderi, ne pregovaraju se pojedinacno (REQ-SW-292).
  const negotiations = market.negotiations.filter((negotiation) => negotiation.origin !== 'tender');
  const openNegotiations = negotiations.filter((negotiation) => negotiation.status === 'offered').length;
  const tabs = [
    { key: 'offers', label: 'Ponude', count: offersData?.offers.length },
    { key: 'negotiations', label: 'Pregovori', count: offersData ? openNegotiations : undefined },
    { key: 'tenders', label: 'Tenderi' },
    { key: 'overview', label: 'Pregled' },
    { key: 'statistics', label: 'Statistika' },
    { key: 'archive', label: 'Arhiva', count: overview?.withdrawn?.length }
  ];
  // Ugovori su na stranici vojske (REQ-SW-180); stari ?tab=contracts otvara Ponude.
  const activeTab = tabs.some((tab) => tab.key === requestedTab) ? requestedTab : 'offers';
  const hasTabData = Boolean(offersData) || OWN_DATA_TABS.includes(activeTab);
  const { tabId, panelId } = gameTabIds(TAB_GROUP, activeTab);

  return (
    <div className="market-command-page" data-tour="page-market">
      <MarketCommandHead simulationId={simulationId} buyers={buyers} buyerStateId={buyerStateId} buyer={offersData?.buyer}
        isLoading={!offersData && market.isLoading} openNegotiations={openNegotiations} onBuyerChange={onBuyerChange} onOpenNegotiations={() => onTabChange('negotiations')} />
      {market.error ? (
        <ErrorState compact title="Market nije osvježen" message={market.error} onRetry={market.reload} isRetrying={market.isLoading} />
      ) : null}
      <div className="dossier-tabs">
        <GameTabs tabs={toGameTabs(tabs)} activeKey={activeTab} onChange={onTabChange} label="Kartice marketa" groupId={TAB_GROUP} />
      </div>

      <GamePanel main className="market-command-panel" role="tabpanel" id={panelId} aria-labelledby={tabId}>
        {!hasTabData && market.isLoading ? <LoadingState message="Učitavanje marketa za izabranog kupca…" /> : null}
        {!hasTabData && !market.isLoading ? <EmptyState title="Podaci za ovog kupca nisu učitani" message="Pokušaj ponovo ili izaberi drugog kupca." /> : null}
        {/* Kartica ostaje montirana i dok se kupac učitava, da filteri i pretraga prežive promjenu kupca. */}
        <div hidden={!hasTabData}>
          {activeTab === 'offers' ? (
            <MarketOffersTab offers={offersData?.offers ?? NO_OFFERS} timeline={timeline} companies={companies} canRequest={Boolean(buyerStateId)} onRequest={onRequestOffer} />
          ) : null}
          {activeTab === 'negotiations' ? <MarketNegotiationsTab negotiations={negotiations} timeline={timeline} onOpen={onOpenNegotiation} withFilter /> : null}
          {activeTab === 'tenders' ? (
            <MarketTendersTab simulationId={simulationId} buyerStateId={buyerStateId} armies={simulation?.armies ?? []} timeline={timeline} onChanged={onChanged} />
          ) : null}
          {activeTab === 'overview' ? <MarketOverviewTab overview={overview} /> : null}
          {activeTab === 'statistics' ? <MarketStatisticsTab simulationId={simulationId} /> : null}
          {activeTab === 'archive' ? <MarketArchiveTab withdrawn={overview?.withdrawn ?? []} timeline={overview?.timeline ?? timeline} legacyWeapons={simulation?.withdrawnMarketWeapons ?? []} /> : null}
        </div>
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
