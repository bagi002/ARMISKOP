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
import MarketTendersTab from './procurement/MarketTendersTab';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';

// Market ugovora: svaka kupovina je ugovor sa jednom kompanijom, i kada je roba na stanju (REQ-SW-160..162, REQ-SW-171).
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
    { key: 'overview', label: 'Pregled trzista' },
    { key: 'statistics', label: 'Statistika' },
    { key: 'archive', label: 'Povuceno naoruzanje', count: overview?.withdrawn?.length }
  ];
  // Ugovori su na stranici vojske (REQ-SW-180); stari ?tab=contracts otvara Ponude.
  const activeTab = tabs.some((tab) => tab.key === requestedTab) ? requestedTab : 'offers';

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="market" />

      <div className="simulation-main-content">
        <PageHero
          title="Vojni market"
          crumbs={buildSimulationCrumbs(simulationId, simulation?.name, 'market')}
          description="Izaberi naoruzanje i klikni Naruci: kompanija salje ponudu, a ti pregovaras o ceni, avansu i roku."
        />

        <MarketBuyerBar simulationId={simulationId} buyers={buyers} buyerStateId={buyerStateId} buyer={offersData.buyer} openNegotiations={openNegotiations} onBuyerChange={onBuyerChange} onOpenNegotiations={() => onTabChange('negotiations')} />
        {market.error ? <p className="form-message error">{market.error}</p> : null}
        <EconomyTabs tabs={tabs} activeKey={activeTab} onChange={onTabChange} />

        {activeTab === 'offers' ? (
          <MarketOffersTab offers={offersData.offers} timeline={timeline} companies={offersData.companies} canRequest={Boolean(buyerStateId)} onRequest={onRequestOffer} />
        ) : null}
        {activeTab === 'negotiations' ? <MarketNegotiationsTab negotiations={negotiations} timeline={timeline} onOpen={onOpenNegotiation} /> : null}
        {activeTab === 'tenders' ? (
          <MarketTendersTab simulationId={simulationId} buyerStateId={buyerStateId} armies={simulation?.armies ?? []} timeline={timeline} onChanged={onChanged} />
        ) : null}
        {activeTab === 'overview' ? <MarketOverviewTab overview={overview} /> : null}
        {activeTab === 'statistics' ? <MarketStatisticsTab simulationId={simulationId} /> : null}
        {activeTab === 'archive' ? <MarketArchiveTab withdrawn={overview?.withdrawn ?? []} timeline={overview?.timeline ?? timeline} legacyWeapons={simulation?.withdrawnMarketWeapons ?? []} /> : null}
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
