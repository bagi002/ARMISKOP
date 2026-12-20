import { SECESSION_OUTCOMES } from '../../../shared/confederation/index.js';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { formatWarDate } from '../utils/simulationWarsUi';
import { describeZoneSettlement, hasAgreementMapChanges } from '../utils/peaceAgreementHistoryUi';
import PeaceAgreementMapDialog from './PeaceAgreementMapDialog';
import PeaceClauseList from './PeaceClauseList';
import { Chip, EmptyState, GameButton } from './ui';


function PeacePartyList({ label, parties, emptyLabel }) {
  return (
    <div className="peace-party-list">
      <span className="peace-party-label">{label}</span>
      {parties.length === 0 ? (
        <p className="ui-muted">{emptyLabel}</p>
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

function PeaceZoneSummary({ agreement }) {
  if (!agreement.territorialPrincipleLabel) return null;
  return (
    <div className="peace-agreement-clauses">
      <span className="peace-party-label">Teritorija: {agreement.territorialPrincipleLabel}</span>
      {agreement.zoneSettlements.length === 0 ? (
        <p className="ui-muted">Nije bilo okupiranih zona za poravnanje.</p>
      ) : (
        <ul className="peace-zone-history">
          {agreement.zoneSettlements.map((zone) => (
            <li key={zone.id} className={`peace-zone-item ${zone.kind === 'ally_return' ? 'ally' : zone.decision}`}>
              <strong>{zone.decisionLabel}</strong> {describeZoneSettlement(zone)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function WarPeacePanel({ simulationId, peaceAgreements, secessionOutcome, desk = false }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('agreement');
  const selected = peaceAgreements.find((entry) => String(entry.id) === requested) ?? peaceAgreements[0];
  const shown = desk && selected ? [selected] : peaceAgreements;
  const select = (id) => {
    setMapAgreement(null);
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('agreement', id);
      return next;
    }, { replace: true });
  };
  const [mapAgreement, setMapAgreement] = useState(null);

  if (peaceAgreements.length === 0) {
    return (
      <EmptyState
        title="Nema potpisanih mirovnih sporazuma"
        message="Učesnici iz aktivnog rata izlaze isključivo kroz mirovni sporazum."
      />
    );
  }

  return (
    <div className="peace-agreement-list">
      {desk ? <label className="ks-war-agreement-select">Potpisani sporazum
        <select value={selected.id} onChange={(event) => select(event.target.value)}>
          {peaceAgreements.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label> : null}
      {desk && requested && String(selected.id) !== requested ? <p role="status">Traženi sporazum više nije dostupan.</p> : null}
      {mapAgreement ? (
        <PeaceAgreementMapDialog simulationId={simulationId} agreement={mapAgreement} onClose={() => setMapAgreement(null)} />
      ) : null}
      {shown.map((agreement) => (
        <article key={agreement.id} className={`peace-agreement-card scope-${agreement.scope}`}>
          <header>
            <div>
              <p className="war-card-kicker">Sporazum #{agreement.id}</p>
              <h4>{agreement.name}</h4>
            </div>
            <div className="peace-agreement-tags">
              <Chip tone="green">{agreement.scopeLabel}</Chip>
              {agreement.endedWar ? <Chip tone="gold">Završio rat</Chip> : null}
              {hasAgreementMapChanges(agreement) ? (
                <GameButton onClick={() => setMapAgreement(agreement)}>
                  Prikaži na mapi
                </GameButton>
              ) : null}
            </div>
          </header>

          <p className="peace-agreement-date">
            Potpisan: {formatWarDate(agreement.signedYear, agreement.signedMonth)}
          </p>
          {agreement.scope === 'ceasefire' ? (
            <p className="peace-agreement-date">
              Prekid vatre traje {agreement.ceasefireDurationMonths} mjeseci, do{' '}
              {formatWarDate(agreement.ceasefireUntilYear, agreement.ceasefireUntilMonth)}.
            </p>
          ) : null}
          {agreement.endedWar && secessionOutcome ? <p>{SECESSION_OUTCOMES[secessionOutcome]}</p> : null}
          {agreement.description ? <p className="peace-agreement-description">{agreement.description}</p> : null}

          <div className="peace-agreement-parties">
            <PeacePartyList label="Potpisnici" parties={agreement.signatories} emptyLabel="Bez zabilježenih potpisnika." />
            <PeacePartyList
              label="Izlaze iz rata"
              parties={agreement.exitedParticipants}
              emptyLabel="Nijedan učesnik nije izašao."
            />
          </div>

          <PeaceZoneSummary agreement={agreement} />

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
