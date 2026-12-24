import useRetryableRecord from '../../hooks/useRetryableRecord';
import { withReturnPath } from '../../utils/cityReturnPath';
import { statePath } from '../../utils/cityEconomyUi';
import { formatRelation } from '../../utils/diplomacyUi';
import { screenRecords } from '../../utils/screenRecords';
import { describeDeadline, describeThreat, resolveThreatStep, treatyLabel } from '../../utils/threatsUi';
import { Chip, EmptyState, GameButton, ViewState } from '../ui';

function ThreatRow({ threat, ownPoints, href }) {
  const view = describeThreat(threat, ownPoints);
  return (
    <li className="ks-threat-row" style={{ '--threat-color': threat.color ?? undefined }}>
      <strong>{threat.name}{view.note ? <small> ({view.note})</small> : null}</strong>
      <Chip tone={view.tone}><span aria-hidden="true">{view.mark}</span> {threat.levelLabel}</Chip>
      <span>{view.reason}</span>
      <span className="ks-tone-quiet">{view.strength}</span>
      <span className="ks-tone-quiet">{view.agreements}</span>
      <GameButton size="small" to={href} aria-label={`Dosije: ${threat.name}`}>Dosije</GameButton>
    </li>
  );
}

function PartnerList({ title, entries, empty, describe, hrefOf }) {
  return (
    <section className="ks-threat-partners">
      <h3>{title}</h3>
      {entries.length ? (
        <ul>
          {entries.map((entry) => (
            <li key={entry.id}><strong>{entry.name}</strong><span>{describe(entry)}</span>
              <GameButton size="small" to={hrefOf(entry)} aria-label={`Dosije: ${entry.name}`}>Dosije</GameButton></li>
          ))}
        </ul>
      ) : <p className="ks-tone-quiet">{empty}</p>}
    </section>
  );
}

function ThreatsRecord({ record, simulationId, returnTo }) {
  const hrefOf = ({ stateId }) => withReturnPath(statePath(simulationId, stateId), returnTo);
  const step = resolveThreatStep(record, simulationId, returnTo);
  const { threats, allies, expiring, ownPoints } = record;
  return (
    <div className="ks-war-register-work ks-threats">
      <section className="ks-plate ks-scroll ks-threat-board" aria-labelledby="ks-threats-title">
        <h2 id="ks-threats-title">Susjedi po opasnosti</h2>
        {threats.length ? (
          <ol className="ks-threat-rows">
            {threats.map((threat) => <ThreatRow key={threat.stateId} threat={threat} ownPoints={ownPoints} href={hrefOf(threat)} />)}
          </ol>
        ) : <EmptyState title="Nema susjeda" message="Nijedna strana država nema granicu sa tobom. Odnose sa ostalima vidiš na ekranu Odnosi."
          action={<GameButton size="small" to={`${statePath(simulationId, record.stateId)}?tab=relations`}>Otvori Odnose</GameButton>} />}
      </section>
      <aside className="ks-plate ks-scroll ks-threat-side" aria-label="Prijedlog i saveznici">
        {threats.length ? (
          <section className="ks-threat-step">
            <h3>{step ? 'Prijedlog' : 'Granica je mirna'}</h3>
            <p>{step ? step.text : 'Nijedan susjed trenutno ne traži poseban korak.'}</p>
            {step ? <GameButton variant="primary" to={step.to}>{step.label}</GameButton> : null}
          </section>
        ) : null}
        <PartnerList title="Saveznici" entries={allies} hrefOf={hrefOf} empty="Nemaš saveznika."
          describe={(ally) => `savez, ${describeDeadline(ally)} · odnos ${formatRelation(ally.relation).replace('-', '−')}`} />
        <PartnerList title="Ugovori koji ističu" entries={expiring} hrefOf={hrefOf} empty="Nijedan ugovor ne ističe u naredna četiri poteza."
          describe={(entry) => `${treatyLabel(entry.kind)}, ${describeDeadline(entry)}`} />
      </aside>
    </div>
  );
}

// U miru: ko nam prijeti i na koga računamo (REQ-SW-1441, Issue #893).
function ThreatsBoard({ simulationId, stateId, returnTo }) {
  const { record, error, isLoading, reload } = useRetryableRecord(screenRecords.threats(simulationId, stateId));
  return (
    <ViewState isLoading={isLoading} error={error} hasData={Boolean(record)} onRetry={reload} loadingMessage="Učitavanje susjeda…" errorTitle="Procjena susjeda nije dostupna">
      {() => <ThreatsRecord record={record} simulationId={simulationId} returnTo={returnTo} />}
    </ViewState>
  );
}

export default ThreatsBoard;
