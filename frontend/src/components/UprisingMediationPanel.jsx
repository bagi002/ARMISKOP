import { GameButton } from './ui';

function UprisingMediationPanel({ mediation, ownedStateIds, isSaving, error, onPropose }) {
  if (!mediation) return null;
  const {
    confederationId, confederationName, block, elapsedMonths, minimumMonths, heldCityCount,
    legitimate, legitimacyReason, settlementDue, nextOfferTurn
  } = mediation;
  return (
    <section className="peace-agreement-card">
      <h4>Posredovanje · {confederationName}</h4>
      <p>Od ustanka je prošlo {elapsedMonths} mjeseci, a prag za posredovanje je {minimumMonths}. Pod kontrolom ustanika je {heldCityCount} gradova iz prvobitnog ustanka.</p>
      <p>Legitimitet ustanka: {legitimate ? 'da' : 'ne'} ({legitimacyReason}).</p>
      {settlementDue ? <p>Rat traje predugo: ponuda uključuje prijem ustanika u konfederaciju sa teritorijom koju drže.</p> : null}
      {nextOfferTurn ? <p>Sljedeća ponuda konfederacije najranije u potezu {nextOfferTurn}.</p> : null}
      {block ? <p>{block}</p> : null}
      {ownedStateIds.has(confederationId) && !block ? (
        <GameButton disabled={isSaving} onClick={onPropose}>Ponudi posredovanje</GameButton>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}

export default UprisingMediationPanel;
