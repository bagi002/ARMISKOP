import { formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';
import { GameButton } from '../ui';
import ContractVariantCard from './ContractVariantCard';

// Ponuda kompanije: poruka, izbor varijante i izabrana varijanta sa potpisom na dnu (REQ-SW-1386).
function NegotiationOffer({ negotiation, variant, onSelect, children, ...card }) {
  const { variants } = negotiation;
  return (
    <section className="negotiation-side negotiation-offer" aria-label="Ponuda kompanije">
      <h4>Ponuda: {negotiation.companyName}</h4>
      <blockquote className="procurement-company-message">
        <p>{negotiation.message}</p>
        <cite>{negotiation.origin === 'proactive' ? 'Ponuda na inicijativu kompanije' : 'Odgovor kompanije po pravilima i parametrima'}</cite>
      </blockquote>
      {variants.length > 1 ? (
        <div className="negotiation-variants" role="group" aria-label="Varijante ponude">
          {variants.map((entry) => (
            <GameButton key={entry.id} size="small" aria-pressed={entry.id === variant?.id} onClick={() => onSelect(entry.id)}>
              <span>{entry.label}</span>
              <strong>{formatMoney(entry.totalValue)}</strong>
              <small>{formatInteger(entry.quantity)} kom · {formatTurn(entry.lastDeliveryTurn, card.timeline)}</small>
            </GameButton>
          ))}
        </div>
      ) : null}
      {children}
      {variant ? <ContractVariantCard key={variant.id} variant={variant} {...card} /> : null}
    </section>
  );
}

export default NegotiationOffer;
