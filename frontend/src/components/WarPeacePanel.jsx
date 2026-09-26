import { formatWarDate } from '../utils/simulationWarsUi';
import PeaceClauseList from './PeaceClauseList';

function PeacePartyList({ label, parties, emptyLabel }) {
  return (
    <div className="peace-party-list">
      <span className="peace-party-label">{label}</span>
      {parties.length === 0 ? (
        <p className="muted-text">{emptyLabel}</p>
      ) : (
        <div className="war-participant-chips">
          {parties.map((party) => (
            <span key={party.id} className={`war-participant-chip side-${party.side.toLowerCase()}`}>
              {party.stateName}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function WarPeacePanel({ peaceAgreements }) {
  if (peaceAgreements.length === 0) {
    return (
      <div className="wars-empty-state">
        <strong>Nema potpisanih mirovnih sporazuma.</strong>
        <span>Ucesnici iz aktivnog rata izlaze iskljucivo kroz mirovni sporazum.</span>
      </div>
    );
  }

  return (
    <div className="peace-agreement-list">
      {peaceAgreements.map((agreement) => (
        <article key={agreement.id} className={`peace-agreement-card scope-${agreement.scope}`}>
          <header>
            <div>
              <p className="war-card-kicker">Sporazum #{agreement.id}</p>
              <h4>{agreement.name}</h4>
            </div>
            <div className="peace-agreement-tags">
              <span className="peace-scope-badge">{agreement.scopeLabel}</span>
              {agreement.endedWar ? <span className="peace-ended-badge">Zavrsio rat</span> : null}
            </div>
          </header>

          <p className="peace-agreement-date">
            Potpisan: {formatWarDate(agreement.signedYear, agreement.signedMonth)}
          </p>
          {agreement.scope === 'ceasefire' ? (
            <p className="peace-agreement-date">
              Prekid vatre traje {agreement.ceasefireDurationMonths} meseci, do{' '}
              {formatWarDate(agreement.ceasefireUntilYear, agreement.ceasefireUntilMonth)}.
            </p>
          ) : null}
          {agreement.description ? <p className="peace-agreement-description">{agreement.description}</p> : null}

          <div className="peace-agreement-parties">
            <PeacePartyList label="Potpisnici" parties={agreement.signatories} emptyLabel="Bez zabelezenih potpisnika." />
            <PeacePartyList
              label="Izlaze iz rata"
              parties={agreement.exitedParticipants}
              emptyLabel="Nijedan ucesnik nije izasao."
            />
          </div>

          <div className="peace-agreement-clauses">
            <span className="peace-party-label">Odredbe</span>
            <PeaceClauseList clauses={agreement.clauses} />
          </div>
        </article>
      ))}
    </div>
  );
}

export default WarPeacePanel;
