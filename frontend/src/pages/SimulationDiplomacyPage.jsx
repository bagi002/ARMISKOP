import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fetchDiplomacy } from '../api/simulationDiplomacyApi';
import CasusBelliList from '../components/diplomacy/CasusBelliList';
import DiplomacyEventList from '../components/diplomacy/DiplomacyEventList';
import MinistryStateCard from '../components/diplomacy/MinistryStateCard';
import OfferList from '../components/diplomacy/OfferList';
import RelationMatrix from '../components/diplomacy/RelationMatrix';
import UnificationOfferList from '../components/diplomacy/UnificationOfferList';
import TreatyList from '../components/diplomacy/TreatyList';
import { EmptyState, LoadingState, GameButton, GamePanel, GameTabs, SectionHeader, StatTile } from '../components/ui';
import { useMultiplayer } from '../context/MultiplayerContext';
import useDiplomacy from '../hooks/useDiplomacy';
import { stateNameMap } from '../utils/diplomacyUi';
import {
  buildMinistryTabs, buildMinistryTiles, buildStateCards, resolveFocusId, resolveFocusOptions, resolveMinistryTab
} from '../utils/foreignMinistryUi';
import useActionToasts from '../hooks/useActionToasts';

// Ministarstvo spoljnih poslova (REQ-SW-371, REQ-SW-591, UI-10): izabrana drzava (moja ili GM bira), plocice,
// mreza kartica drzava sa odnosom u bojama i tabovi za matricu, ponude, sporazume, dogadjaje i povode za rat.
function SimulationDiplomacyPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const access = useMultiplayer();
  const diplomacy = useDiplomacy(() => fetchDiplomacy(simulationId), [simulationId], { onUnified: () => access?.reloadOwnership?.() });
  const { record } = diplomacy;
  useActionToasts({ notice: diplomacy.notice, error: record ? diplomacy.error : '' });
  const names = useMemo(() => stateNameMap(record?.states, record?.formerStates), [record]);
  const { options, readOnly } = useMemo(() => resolveFocusOptions(record?.states, access), [record, access]);
  const focusId = resolveFocusId(options, searchParams.get('state'));
  const focusState = record?.states.find((state) => state.id === focusId) ?? null;
  const cards = useMemo(
    () => (record && focusId !== null ? buildStateCards({ focusId, states: record.states, relations: record.relations, treaties: record.treaties }) : []),
    [record, focusId]
  );
  const activeTab = resolveMinistryTab(searchParams.get('tab'));
  const updateParams = (changes) => setSearchParams({ ...Object.fromEntries(searchParams), ...changes });
  // Svoja → tab Odnosi; tudja u SP/MP → diplomatski pregled (REQ-SW-615).
  const stateLink = (stateId) => {
    const owned = !access.usesSeats || access.ownsState(stateId);
    return {
      path: owned
        ? `/simulations/${simulationId}/states/${stateId}?tab=relations`
        : `/simulations/${simulationId}/states/${stateId}`,
      label: owned ? 'Odnosi' : 'Pregled'
    };
  };

  if (diplomacy.error && !record) {
    return <EmptyState title="Diplomatija nije dostupna" message={diplomacy.error} action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />;
  }
  if (!record) return <LoadingState message="Ucitavanje diplomatije..." />;

  const actions = focusState && !readOnly ? (
    <GameButton variant="primary" to={`/simulations/${simulationId}/states/${focusState.id}?tab=relations`}>Posalji ponudu</GameButton>
  ) : null;

  return (
    <div className="dossier-page ministry-page" data-tour="page-diplomacy">
      <SectionHeader
        as="h1"
        eyebrow={`Diplomatija · potez ${record.turnNumber}`}
        title="Ministarstvo spoljnih poslova"
        description="Odnosi -100 do +100, reputacija, sporazumi i ponude. Na ponudu odgovara drzava kojoj je upucena, a povlaci je posiljalac; nove ponude se salju iz kartice Odnosi na stranici drzave."
        actions={actions}
      />
      <div className="dossier-toolbar">
        <label className="ministry-focus">
          <span>{readOnly ? 'Pogled iz drzave' : 'Moja drzava'}</span>
          <select className="dossier-select" value={focusId ?? ''} onChange={(event) => updateParams({ state: event.target.value })}>
            {options.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
          </select>
        </label>
        {readOnly ? <span className="dossier-count">samo za citanje</span> : null}
      </div>
      <section className="dossier-tiles" aria-label="Diplomatski pokazatelji">
        {buildMinistryTiles({ cards, focusState, offers: record.offers, treaties: record.treaties }).map((tile) => (
          <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} />
        ))}
      </section>
      <div className="dossier-tabs">
        <GameTabs label="Diplomatija" tabs={buildMinistryTabs(record)} activeKey={activeTab} onChange={(key) => updateParams({ tab: key })} />
      </div>
      <GamePanel className="ministry-panel">
        {activeTab === 'states' ? (
          cards.length === 0 ? <EmptyState title="Nema drugih drzava" message="U partiji nema drugih drzava za diplomatiju." /> : (
            <ul className="ministry-grid">
              {cards.map((card) => {
                const link = stateLink(card.id);
                return <MinistryStateCard key={card.id} card={card} dossierPath={link.path} linkLabel={link.label} />;
              })}
            </ul>
          )
        ) : null}
        {activeTab === 'matrix' ? <RelationMatrix simulationId={simulationId} states={record.states} relations={record.relations} /> : null}
        {activeTab === 'offers' ? (
          <>
          <OfferList offers={record.offers} names={names} access={access} busy={diplomacy.busy}
            onAnswer={(offer, answer) => diplomacy.answerOffer(simulationId, offer, answer)} />
          {record.unifications?.length ? (
            <UnificationOfferList offers={record.unifications} access={access} busy={diplomacy.busy}
              onAnswer={(offer, answer) => diplomacy.answerUnification(simulationId, offer, answer)} />
          ) : null}
          </>
        ) : null}
        {activeTab === 'treaties' ? (
          <TreatyList treaties={record.treaties} names={names} access={access} busy={diplomacy.busy} emptyText="Nema aktivnih sporazuma."
            onCancelAlliance={(treaty, stateId) => diplomacy.cancelAlliance(simulationId, treaty, stateId)} />
        ) : null}
        {activeTab === 'events' ? <DiplomacyEventList events={record.events} names={names} /> : null}
        {activeTab === 'casus' ? <CasusBelliList entries={record.casusBelli} names={names} /> : null}
      </GamePanel>
    </div>
  );
}

export default SimulationDiplomacyPage;
