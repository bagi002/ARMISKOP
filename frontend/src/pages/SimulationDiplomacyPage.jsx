import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { fetchDiplomacy } from '../api/simulationDiplomacyApi';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import DiplomacyEventList from '../components/diplomacy/DiplomacyEventList';
import OfferList from '../components/diplomacy/OfferList';
import RelationMatrix from '../components/diplomacy/RelationMatrix';
import TreatyList from '../components/diplomacy/TreatyList';
import { useMultiplayer } from '../context/MultiplayerContext';
import useDiplomacy from '../hooks/useDiplomacy';
import { stateNameMap } from '../utils/diplomacyUi';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';

// Stranica Diplomatija (REQ-SW-371): matrica odnosa, reputacije, sporazumi, ponude i dogadjaji.
function SimulationDiplomacyPage() {
  const { simulationId } = useParams();
  const { isMultiplayer } = useMultiplayer();
  const diplomacy = useDiplomacy(() => fetchDiplomacy(simulationId), [simulationId]);
  const { record } = diplomacy;
  const names = useMemo(() => stateNameMap(record?.states), [record]);
  const canAct = !isMultiplayer;
  const casusBelli = record?.casusBelli ?? [];

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="diplomacy" />
      <div className="simulation-main-content diplomacy-page">
        <PageHero
          title="Odnosi i sporazumi"
          crumbs={buildSimulationCrumbs(simulationId, '', 'diplomacy')}
          description="Odnosi svih drzava (-100 do +100), reputacija, aktivni sporazumi i ponude. Ponude salje i na njih odgovara GM; nove ponude se prave u kartici Odnosi na stranici drzave."
        />
        {isMultiplayer ? (
          <p className="form-message">U multiplayeru je diplomatija samo za citanje dok vlada ne dobije ministra spoljnih poslova.</p>
        ) : null}
        {diplomacy.error ? <p className="form-message error" role="alert">{diplomacy.error}</p> : null}
        {diplomacy.notice ? <p className="form-message success" role="status">{diplomacy.notice}</p> : null}
        {!record ? <section className="panel-card"><p className="muted-text">Ucitavanje diplomatije...</p></section> : (
          <>
            <section className="panel-card">
              <h2>Matrica odnosa</h2>
              <RelationMatrix simulationId={simulationId} states={record.states} relations={record.relations} />
            </section>
            <div className="diplomacy-columns">
              <section className="panel-card">
                <h2>Ponude na cekanju</h2>
                <OfferList offers={record.offers} names={names} canAct={canAct} busy={diplomacy.busy}
                  onAnswer={(offer, answer) => diplomacy.answerOffer(simulationId, offer, answer)} />
              </section>
              <section className="panel-card">
                <h2>Aktivni sporazumi</h2>
                <TreatyList treaties={record.treaties} names={names} canAct={canAct} busy={diplomacy.busy}
                  onCancelAlliance={(treaty, stateId) => diplomacy.cancelAlliance(simulationId, treaty, stateId)} emptyText="Nema aktivnih sporazuma." />
              </section>
            </div>
            <div className="diplomacy-columns">
              <section className="panel-card">
                <h2>Posljednji dogadjaji</h2>
                <DiplomacyEventList events={record.events} names={names} />
              </section>
              <section className="panel-card">
                <h2>Povodi za rat</h2>
                {casusBelli.length === 0 ? <p className="muted-text">Nema odbijenih ultimatuma u posljednjih 12 poteza.</p> : (
                  <ul className="diplomacy-list">
                    {casusBelli.map((entry) => (
                      <li key={`${entry.holderStateId}:${entry.againstStateId}:${entry.turnNumber}`} className="diplomacy-item">
                        <div>
                          <strong>{names.get(entry.holderStateId)} protiv {names.get(entry.againstStateId)}</strong>
                          <span className="muted-text">Potez {entry.turnNumber}: {entry.reason}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default SimulationDiplomacyPage;
