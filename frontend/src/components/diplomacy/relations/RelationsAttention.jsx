import { groupDecisions } from '../../../utils/relationsBriefUi';
import { requestOpenDispatch } from '../../../utils/dispatchUi';
import { GameButton, GamePanel } from '../../ui';
import OfferList from '../OfferList';
import UnificationOfferList from '../UnificationOfferList';

function Offers({ offers, unifications, context }) {
  const { names, cityNames, access, busy, onAnswerOffer, onAnswerUnification } = context;
  return (
    <>
      {offers.length ? (
        <OfferList offers={offers} names={names} cityNames={cityNames} access={access} busy={busy} onAnswer={onAnswerOffer} />
      ) : null}
      {unifications.length ? (
        <UnificationOfferList offers={unifications} access={access} busy={busy} onAnswer={onAnswerUnification} />
      ) : null}
    </>
  );
}

function Task({ title, children, action }) {
  return (
    <div className="rel-task">
      <strong>{title}</strong>
      {action}
      {children ? <div className="rel-task-detail">{children}</div> : null}
    </div>
  );
}

// Sve sto ceka odgovor ove drzave, sa radnjom na licu mjesta (REQ-SW-680).
function RelationsAttention({ simulationId, attention, isOwn, context }) {
  const { incoming, incomingUnifications, outgoing, outgoingUnifications, decisions, negotiations, proposals, total } = attention;
  const sent = outgoing.length + outgoingUnifications.length;
  const title = isOwn ? `Ceka tvoj odgovor: ${total}` : `Ponude na cekanju: ${sent}`;

  return (
    <GamePanel className="rel-attention" eyebrow={isOwn ? 'Na potezu si ti' : 'Pregled'} title={title} accent={total ? 'gold' : 'none'}>
      <div className="rel-attention-body">
        <Offers offers={incoming} unifications={incomingUnifications} context={context} />
        {groupDecisions(decisions, context.names).map((group) => (
          <Task key={group.kind} title={group.count > 1 ? `${group.title} (${group.count})` : group.title}
            action={<GameButton size="small" variant="primary" onClick={requestOpenDispatch}>Otvori depese</GameButton>}>
            {group.details.length ? <span>{group.details.map((item) => item.text).join(' · ')}</span> : null}
            <span className="rel-dim">Rok: potez {group.deadline}</span>
          </Task>
        ))}
        {negotiations.map((entry) => (
          <Task key={entry.id} title={`Pregovor o miru: ${entry.warName}`}
            action={<GameButton size="small" variant="primary" to={`/simulations/${simulationId}/wars?tab=peace`}>Odgovori</GameButton>} />
        ))}
        {proposals ? (
          <Task title={`Predlozi za tvoj pristanak (${proposals})`}
            action={<GameButton size="small" variant="primary" onClick={() => context.access.setInboxOpen?.(true)}>Otvori predloge</GameButton>} />
        ) : null}
        {isOwn && !total ? <p className="rel-calm">Nista ne ceka tvoj odgovor.</p> : null}
        {sent ? (
          <div className="rel-sent">
            {isOwn ? <h4>Poslato, ceka drugu stranu ({sent})</h4> : null}
            <Offers offers={outgoing} unifications={outgoingUnifications} context={context} />
          </div>
        ) : null}
        {!isOwn && !sent ? <p className="rel-calm">Nema ponuda na cekanju.</p> : null}
      </div>
    </GamePanel>
  );
}

export default RelationsAttention;
