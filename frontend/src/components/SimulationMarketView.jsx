import EconomyTabs from './EconomyTabs';
import PageHero from './PageHero';
import SimulationSidebar from './SimulationSidebar';
import ContractRequestModal from './procurement/ContractRequestModal';
import MarketArchiveTab from './procurement/MarketArchiveTab';
import MarketBuyerBar from './procurement/MarketBuyerBar';
import MarketNegotiationsTab from './procurement/MarketNegotiationsTab';
import MarketOffersTab from './procurement/MarketOffersTab';
import MarketOverviewTab from './procurement/MarketOverviewTab';
import MarketStatisticsTab from './procurement/MarketStatisticsTab';

// Market ugovora: svaka kupovina je ugovor sa jednom kompanijom, i kada je roba na stanju (REQ-SW-160..162, REQ-SW-171).
function SimulationMarketView({
  simulationId, simulation, market, buyerStateId, activeTab: requestedTab, modal,
  onBuyerChange, onTabChange, onRequestOffer, onOpenNegotiation, onCloseModal, onChanged
}) {
  const { offersData, negotiations, overview } = market;
  const timeline = offersData.timeline;
  const openNegotiations = negotiations.filter((negotiation) => negotiation.status === 'offered').length;
  const tabs = [
    { key: 'offers', label: 'Ponude', count: offersData.offers.length },
    { key: 'negotiations', label: 'Pregovori', count: openNegotiations },
    { key: 'overview', label: 'Pregled trzista' },
    { key: 'statistics', label: 'Statistika' },
    { key: 'archive', label: 'Arhiva' }
  ];
  // Ugovori su na stranici vojske (REQ-SW-180); stari ?tab=contracts otvara Ponude.
  const activeTab = tabs.some((tab) => tab.key === requestedTab) ? requestedTab : 'offers';

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="market" />

      <div className="simulation-main-content">
        <PageHero
          title={`${simulation?.name ?? 'Simulacija'} - Vojni market`}
          description="Ponude sedam AI kompanija. Svaka kupovina ide preko ugovora sa jednom kompanijom: roba sa stanja ili iz proizvodnje, uz pregovor o ceni, avansu i rokovima."
        />

        <MarketBuyerBar buyers={offersData.buyers} buyerStateId={buyerStateId} buyer={offersData.buyer} onBuyerChange={onBuyerChange} />
        {market.error ? <p className="form-message error">{market.error}</p> : null}
        <EconomyTabs tabs={tabs} activeKey={activeTab} onChange={onTabChange} />

        {activeTab === 'offers' ? (
          <MarketOffersTab offers={offersData.offers} companies={offersData.companies} canRequest={Boolean(buyerStateId)} onRequest={onRequestOffer} />
        ) : null}
        {activeTab === 'negotiations' ? <MarketNegotiationsTab negotiations={negotiations} timeline={timeline} onOpen={onOpenNegotiation} /> : null}
        {activeTab === 'overview' ? <MarketOverviewTab overview={overview} /> : null}
        {activeTab === 'statistics' ? <MarketStatisticsTab simulationId={simulationId} /> : null}
        {activeTab === 'archive' ? <MarketArchiveTab archived={overview?.archived ?? []} legacyWeapons={simulation?.withdrawnMarketWeapons ?? []} /> : null}
      </div>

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
