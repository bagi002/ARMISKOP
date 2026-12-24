import { EmptyState, ErrorState, GamePanel, GameTabPanels, GameTabs, LoadingState } from './ui';
import { toGameTabs } from '../utils/dossierUi';
import { buildProgressRows, countAwaiting, isProgressTab } from '../utils/procurementProgressUi';
import ContractRequestModal from './procurement/ContractRequestModal';
import MarketArchiveTab from './procurement/MarketArchiveTab';
import MarketCommandHead from './procurement/MarketCommandHead';
import MarketDeskBar from './procurement/MarketDeskBar';
import MarketNegotiationsTab from './procurement/MarketNegotiationsTab';
import MarketProgressTab from './procurement/MarketProgressTab';
import MarketOffersDesk from './procurement/MarketOffersDesk';
import MarketOffersTab from './procurement/MarketOffersTab';
import MarketOverviewTab from './procurement/MarketOverviewTab';
import MarketStatisticsTab from './procurement/MarketStatisticsTab';
import MarketTendersTab from './procurement/MarketTendersTab';

const TAB_GROUP = 'market';
const NO_OFFERS = Object.freeze([]);
// Kartice sa sopstvenim podacima; ostale prikazuju podatke marketa izabranog kupca.
const OWN_DATA_TABS = ['tenders', 'progress', 'statistics'];

// Market ugovora: svaka kupovina je ugovor sa jednom kompanijom, i kada je roba na stanju (REQ-SW-160..162, REQ-SW-171).
// Varijanta Štab (REQ-SW-1050): zaglavlje sa kupcem, tabovi (GameTabs) iznad jednog glavnog panela; osvježavanje
// koje ne uspije ostavlja prikaz i nudi "Pokušaj ponovo". Dok se novi kupac učitava, podaci prethodnog se ne vide (REQ-SW-1203).
function SimulationMarketView({
  simulationId, simulation, market, buyers, buyerStateId, armyTarget, armyReturn, activeTab: requestedTab, modal, desk = false, tenderRecord = null,
  onBuyerChange, onArmyChange, onTabChange, onStartTender, onRequestOffer, onOpenNegotiation, onCloseModal, onChanged
}) {
  const { offersData, overview, timeline, companies } = market;
  // Ponude sa tendera se biraju na kartici Tenderi, ne pregovaraju se pojedinacno (REQ-SW-292).
  const negotiations = market.negotiations.filter((negotiation) => negotiation.origin !== 'tender'
    && (!desk || (buyerStateId && Number(negotiation.stateId) === Number(buyerStateId))));
  const openNegotiations = negotiations.filter((negotiation) => negotiation.status === 'offered').length;
  // Komandni sto: pregovori i tenderi su jedan spisak, a broj na kartici je samo ono što čeka igrača (REQ-SW-1458).
  const tenders = (tenderRecord?.tenders ?? []).filter(({ stateId }) => Boolean(buyerStateId) && Number(stateId) === Number(buyerStateId));
  const progressRows = desk ? buildProgressRows({ negotiations, tenders, timeline }) : [];
  const tabs = [
    { key: 'offers', label: 'Ponude', count: offersData?.offers.length },
    ...(desk ? [{ key: 'progress', label: 'U toku', count: offersData ? countAwaiting(progressRows) : undefined }] : [
      { key: 'negotiations', label: 'Pregovori', count: offersData ? openNegotiations : undefined },
      { key: 'tenders', label: 'Tenderi' }
    ]),
    { key: 'overview', label: 'Pregled' },
    { key: 'statistics', label: 'Statistika' },
    { key: 'archive', label: 'Arhiva', count: overview?.withdrawn?.length }
  ];
  // Ugovori su na stranici vojske (REQ-SW-180); stari ?tab=contracts otvara Ponude.
  const knownTab = desk && isProgressTab(requestedTab) ? 'progress' : requestedTab;
  const activeTab = tabs.some((tab) => tab.key === knownTab) ? knownTab : 'offers';
  const hasTabData = Boolean(offersData) || OWN_DATA_TABS.includes(activeTab);
  const gameTabs = toGameTabs(tabs);
  const navigation = <GameTabs tabs={gameTabs} activeKey={activeTab} onChange={onTabChange} label={desk ? 'Kartice nabavke' : 'Kartice marketa'} groupId={TAB_GROUP} />;
  const head = {
    simulationId, buyers, buyerStateId, buyer: offersData?.buyer, isLoading: !offersData && market.isLoading, openNegotiations,
    onBuyerChange, onOpenNegotiations: () => onTabChange('negotiations')
  };

  return (
    <div className={desk ? 'market-command-page ks-market-page' : 'market-command-page'} data-tour="page-market">
      {desk ? <MarketDeskBar {...head} tabs={navigation} armyTarget={armyTarget} armyReturn={armyReturn} onArmyChange={onArmyChange} />
        : <MarketCommandHead {...head} />}
      {market.error ? (
        <ErrorState compact title="Market nije osvježen" message={market.error} onRetry={market.reload} isRetrying={market.isLoading} />
      ) : null}
      {desk ? null : <div className="dossier-tabs">{navigation}</div>}

      {/* Svaka kartica ima svoj panel (REQ-SW-1220), pa aria-controls neaktivne kartice ne pokazuje na nepostojeći element. */}
      <GameTabPanels tabs={gameTabs} groupId={TAB_GROUP} activeKey={activeTab} className={desk ? `ks-market-panel ks-market-panel-${activeTab}` : undefined}>
        <GamePanel main className="market-command-panel">
          {!hasTabData && market.isLoading ? <LoadingState message="Učitavanje marketa za izabranog kupca…" /> : null}
          {!hasTabData && !market.isLoading ? <EmptyState title="Podaci za ovog kupca nisu učitani" message="Pokušaj ponovo ili izaberi drugog kupca." /> : null}
          {/* Kartica ostaje montirana i dok se kupac učitava, da filteri i pretraga prežive promjenu kupca. */}
          <div hidden={!hasTabData}>
            {activeTab === 'offers' && desk ? (
              <MarketOffersDesk offers={offersData?.offers ?? NO_OFFERS} timeline={timeline} companies={companies}
                buyer={buyerStateId ? offersData?.buyer : null} armyReady={Boolean(armyTarget?.armyId)} onRequest={onRequestOffer} onStartTender={onStartTender} />
            ) : null}
            {activeTab === 'offers' && !desk ? (
              <MarketOffersTab offers={offersData?.offers ?? NO_OFFERS} timeline={timeline} companies={companies} canRequest={Boolean(buyerStateId)} onRequest={onRequestOffer} />
            ) : null}
            {activeTab === 'negotiations' ? <MarketNegotiationsTab negotiations={negotiations} timeline={timeline} onOpen={onOpenNegotiation} withFilter /> : null}
            {activeTab === 'progress' ? (
              <MarketProgressTab simulationId={simulationId} buyerStateId={buyerStateId} buyerBudget={offersData?.buyer?.budget} armies={simulation?.armies ?? []}
                initialArmyId={armyTarget?.armyId} timeline={timeline} rows={progressRows} tenderRecord={tenderRecord} onChanged={onChanged} />
            ) : null}
            {activeTab === 'tenders' ? (
              <MarketTendersTab simulationId={simulationId} buyerStateId={buyerStateId} armies={simulation?.armies ?? []}
                initialArmyId={armyTarget?.armyId} timeline={timeline} tenderRecord={tenderRecord} />
            ) : null}
            {activeTab === 'overview' ? <MarketOverviewTab overview={overview} /> : null}
            {activeTab === 'statistics' ? <MarketStatisticsTab simulationId={simulationId} /> : null}
            {activeTab === 'archive' ? <MarketArchiveTab withdrawn={overview?.withdrawn ?? []} timeline={overview?.timeline ?? timeline} legacyWeapons={simulation?.withdrawnMarketWeapons ?? []} /> : null}
          </div>
        </GamePanel>
      </GameTabPanels>

      <ContractRequestModal
        desk={desk} buyerBudget={offersData?.buyer?.budget}
        simulationId={simulationId}
        offer={modal.offer}
        existingNegotiation={modal.negotiation}
        buyerStateId={buyerStateId || modal.negotiation?.stateId}
        initialArmyId={armyTarget?.armyId}
        armies={simulation?.armies ?? []}
        timeline={timeline}
        onClose={onCloseModal}
        onChanged={onChanged}
      />
    </div>
  );
}

export default SimulationMarketView;
