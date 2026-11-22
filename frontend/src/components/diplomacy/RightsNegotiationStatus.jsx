import { Chip } from '../ui';

// Gdje je moj predlog konfederaciji i kada stize odgovor (REQ-SW-664).
function RightsNegotiationStatus({ negotiation }) {
  if (!negotiation) return null;
  const { label, tone, createdTurn, resolvedTurn, requested, detail } = negotiation;
  return (
    <div role="status">
      <p>
        <strong>Tvoj posljednji predlog:</strong> <Chip tone={tone}>{label}</Chip>{' '}
        <span className="ui-muted">
          poslat u potezu {createdTurn}{resolvedTurn === null ? '' : ` · odgovor u potezu ${resolvedTurn}`}
        </span>
      </p>
      <p>Trazeno: {requested}</p>
      {detail ? <p className="ui-muted">{detail}</p> : null}
    </div>
  );
}

export default RightsNegotiationStatus;
