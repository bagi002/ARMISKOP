import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchStateRelations } from '../../api/simulationDiplomacyApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useDiplomacy from '../../hooks/useDiplomacy';
import { formatRelation, relationTone, stateNameMap } from '../../utils/diplomacyUi';
import DiplomacyEventList from './DiplomacyEventList';
import OfferList from './OfferList';
import TreatyList from './TreatyList';
import TreatyOfferForm from './TreatyOfferForm';
import UltimatumForm from './UltimatumForm';

function RelationRanking({ simulationId, title, entries }) {
  return (
    <section className="panel-card">
      <h3>{title}</h3>
      <ul className="diplomacy-ranking">
        {entries.map((entry) => (
          <li key={entry.stateId}>
            <Link to={`/simulations/${simulationId}/states/${entry.stateId}?tab=relations`}>{entry.name}</Link>
            <span className={`diplomacy-pill tone-${relationTone(entry.value)}`}>{formatRelation(entry.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Kartica "Odnosi" (REQ-SW-371): reputacija, najbolji i najgori odnosi, sporazumi, ponude, povodi i istorija.
function StateRelationsTab({ simulationId, stateId }) {
  const numericStateId = Number(stateId);
  const { isMultiplayer } = useMultiplayer();
  const diplomacy = useDiplomacy(() => fetchStateRelations(simulationId, stateId), [simulationId, stateId]);
  const [form, setForm] = useState(null);
  const { record } = diplomacy;
  const names = useMemo(() => stateNameMap(record?.states), [record]);
  const cityNames = useMemo(() => new Map((record?.ultimatumOptions?.cities ?? []).map((city) => [city.id, city.name])), [record]);
  const canAct = !isMultiplayer;

  if (!record) {
    return <section className="panel-card">{diplomacy.error ? <p className="form-message error">{diplomacy.error}</p> : <p className="muted-text">Ucitavanje odnosa...</p>}</section>;
  }

  const submitOffer = async (offer) => {
    if (await diplomacy.sendOffer(simulationId, offer)) setForm(null);
  };

  return (
    <div className="state-detail-tab diplomacy-tab">
      <section className="panel-card diplomacy-tab-head">
        <div>
          <h2>Odnosi drzave {record.state.name}</h2>
          <p className="muted-text">Reputacija: <strong>{Math.round(record.state.reputation)}</strong> / 100 (pocetna 70)</p>
        </div>
        {canAct ? (
          <div className="diplomacy-form-actions">
            <button type="button" className="button" onClick={() => setForm('treaty')}>Ponudi sporazum</button>
            <button type="button" className="button danger" onClick={() => setForm('ultimatum')}>Ultimatum</button>
          </div>
        ) : <p className="muted-text">U multiplayeru je diplomatija samo za citanje.</p>}
      </section>
      {diplomacy.error ? <p className="form-message error" role="alert">{diplomacy.error}</p> : null}
      {diplomacy.notice ? <p className="form-message success" role="status">{diplomacy.notice}</p> : null}
      {form === 'treaty' ? (
        <section className="panel-card">
          <h3>Ponudi sporazum</h3>
          <TreatyOfferForm stateId={numericStateId} states={record.states} busy={diplomacy.busy} onSubmit={submitOffer} onCancel={() => setForm(null)} />
        </section>
      ) : null}
      {form === 'ultimatum' ? (
        <section className="panel-card">
          <h3>Ultimatum</h3>
          <UltimatumForm stateId={numericStateId} states={record.states} options={record.ultimatumOptions} busy={diplomacy.busy}
            onSubmit={submitOffer} onCancel={() => setForm(null)} />
        </section>
      ) : null}
      <div className="diplomacy-columns">
        <RelationRanking simulationId={simulationId} title="Najbolji odnosi" entries={record.best} />
        <RelationRanking simulationId={simulationId} title="Najgori odnosi" entries={record.worst} />
      </div>
      <div className="diplomacy-columns">
        <section className="panel-card">
          <h3>Sporazumi</h3>
          <TreatyList treaties={record.treaties} names={names} canAct={canAct} busy={diplomacy.busy} actingStateId={numericStateId}
            onCancelAlliance={(treaty, actingId) => diplomacy.cancelAlliance(simulationId, treaty, actingId)} />
        </section>
        <section className="panel-card">
          <h3>Ponude i ultimatumi</h3>
          <OfferList offers={record.offers} names={names} cityNames={cityNames} canAct={canAct} busy={diplomacy.busy}
            onAnswer={(offer, answer) => diplomacy.answerOffer(simulationId, offer, answer)} emptyText="Nema ponuda." />
        </section>
      </div>
      <div className="diplomacy-columns">
        <section className="panel-card">
          <h3>Povodi za rat</h3>
          {record.casusBelli.length === 0 ? <p className="muted-text">Nema povoda.</p> : (
            <ul className="diplomacy-list">
              {record.casusBelli.map((entry) => (
                <li key={`${entry.holderStateId}:${entry.againstStateId}:${entry.turnNumber}`} className="diplomacy-item">
                  <div>
                    <strong>{names.get(entry.holderStateId)} ima povod protiv: {names.get(entry.againstStateId)}</strong>
                    <span className="muted-text">Potez {entry.turnNumber}: {entry.reason}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel-card">
          <h3>Istorija odnosa</h3>
          <DiplomacyEventList events={record.events} names={names} />
        </section>
      </div>
    </div>
  );
}

export default StateRelationsTab;
