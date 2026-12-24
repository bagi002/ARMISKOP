import { formatInteger, formatMoney, formatTurnDistance, formatTurnMonth } from '../../utils/procurementUi';

function VariantFace({ variant, timeline }) {
  const isShort = Number(variant.quantity) < Number(variant.requestedQuantity);
  return (
    <>
      <span className="negotiation-variant-name">{variant.label}</span>
      <strong>{formatMoney(variant.totalValue)}</strong>
      <span className={isShort ? 'is-short' : undefined}>{formatInteger(variant.quantity)}{isShort ? ` od ${formatInteger(variant.requestedQuantity)}` : ''} kom</span>
      <span>sve stiže {formatTurnDistance(variant.lastDeliveryTurn, timeline)} <small>{formatTurnMonth(variant.lastDeliveryTurn, timeline)}</small></span>
    </>
  );
}

// Varijante ponude jedna pored druge (REQ-SW-1463): cijena, količina i kad stiže sve. Jedna varijanta nije izbor, pa nije ni dugme.
function NegotiationVariants({ variants, selectedId, onSelect, timeline }) {
  if (variants.length === 0) return null;
  if (variants.length === 1) {
    return <div className="negotiation-variants"><div className="negotiation-variant is-only"><VariantFace variant={variants[0]} timeline={timeline} /></div></div>;
  }
  return (
    <div className="negotiation-variants" role="group" aria-label="Varijante ponude">
      {variants.map((variant) => (
        <button key={variant.id} type="button" className="negotiation-variant" aria-pressed={variant.id === selectedId} onClick={() => onSelect(variant.id)}>
          <VariantFace variant={variant} timeline={timeline} />
        </button>
      ))}
    </div>
  );
}

export default NegotiationVariants;
