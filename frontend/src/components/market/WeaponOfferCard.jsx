import { PHASE_LABELS, POSITION_LABELS, categoryLabel, formatInteger, formatMoney, formatSignedPercent } from '../../utils/procurementUi';
import { buildStatBars, categoryTone, isNewListing } from '../../utils/weaponCategoryUi';
import WeaponCategoryArt from './WeaponCategoryArt';

// Kartica ponude: slika kategorije, statistike, uslovi isporuke i dugme „Naruci“ (REQ-SW-256).
function OfferBadges({ offer, timeline }) {
  const adjustment = Number(offer.marketAdjustment ?? 0);
  return (
    <div className="weapon-card-badges">
      {isNewListing(offer, timeline) ? <span className="weapon-badge new">Novo</span> : null}
      {Math.abs(adjustment) >= 0.005 ? (
        <span className={`weapon-badge ${adjustment < 0 ? 'discount' : 'surcharge'}`} title={offer.adjustmentReason ?? ''}>
          {formatSignedPercent(adjustment)}
        </span>
      ) : null}
    </div>
  );
}

function StatBars({ offer }) {
  return (
    <ul className="weapon-stat-bars">
      {buildStatBars(offer).map((stat) => (
        <li key={stat.key} className={`stat-${stat.key}`}>
          <span className="weapon-stat-label">{stat.label}</span>
          <span className="weapon-stat-track"><span style={{ width: `${Math.round(stat.share * 100)}%` }} /></span>
          <strong>{formatInteger(stat.value)}</strong>
        </li>
      ))}
    </ul>
  );
}

function SupplyOptions({ offer }) {
  const hasStock = offer.freeStock > 0;
  return (
    <div className="weapon-supply">
      <div className={`weapon-supply-row ${hasStock ? 'ready' : 'off'}`}>
        <span>Sa stanja</span>
        {hasStock ? <strong>{formatMoney(offer.stockPrice)}</strong> : <em>nema</em>}
        <small>{hasStock ? `${formatInteger(offer.freeStock)} kom odmah` : 'prazno skladiste'}</small>
      </div>
      <div className={`weapon-supply-row ${offer.canProduce ? 'ready' : 'off'}`}>
        <span>Proizvodnja</span>
        {offer.canProduce ? <strong>{formatMoney(offer.price)}</strong> : <em>nema</em>}
        <small>{offer.canProduce ? `rok ${offer.leadTimeTurns ?? '?'} pot. · do ${formatInteger(offer.maxOrderQuantity ?? offer.producibleUnits)} kom` : 'linija ne radi'}</small>
      </div>
    </div>
  );
}

function OrderButton({ offer, canRequest, onRequest }) {
  if (offer.unavailableReason) return <p className="weapon-card-blocked">{offer.unavailableReason}</p>;
  return (
    <button type="button" className="button primary weapon-order-button" disabled={!canRequest} title={canRequest ? '' : 'Izaberi drzavu kupca'} onClick={() => onRequest(offer)}>
      Naruci
    </button>
  );
}

function WeaponOfferCard({ offer, timeline, canRequest, onRequest }) {
  const held = Number(offer.negotiationHeldUnits ?? 0);
  return (
    <article className={`weapon-card tone-${categoryTone(offer.category)} ${offer.unavailableReason ? 'is-blocked' : ''}`}>
      <div className="weapon-card-art">
        <span className="weapon-card-category">{categoryLabel(offer.category)}</span>
        <OfferBadges offer={offer} timeline={timeline} />
        <WeaponCategoryArt category={offer.category} />
      </div>
      <div className="weapon-card-body">
        <header>
          <h3 title={offer.name}>{offer.name}</h3>
          <p>{offer.companyName} · {offer.family}</p>
        </header>
        <div className="weapon-card-tags">
          <span>{POSITION_LABELS[offer.position] ?? offer.position}</span>
          <span>{PHASE_LABELS[offer.phase] ?? offer.phase}</span>
          <span title="Borbeni poeni po jedinici">BP {formatInteger(offer.combatPoints)}</span>
          {held > 0 ? <span className="held" title="Jedinice zadrzane u otvorenim pregovorima">{formatInteger(held)} u pregovoru</span> : null}
        </div>
        <StatBars offer={offer} />
        <SupplyOptions offer={offer} />
        <OrderButton offer={offer} canRequest={canRequest} onRequest={onRequest} />
      </div>
    </article>
  );
}

export default WeaponOfferCard;
