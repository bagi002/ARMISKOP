import { PHASE_LABELS, POSITION_LABELS, categoryLabel, formatInteger, formatMoney, formatSignedPercent, formatWeaponStat } from '../../utils/procurementUi';
import { barPercent } from '../../utils/procurementTone';
import { buildStatBars, categoryTone, isNewListing } from '../../utils/weaponCategoryUi';
import { Chip, GameButton, GamePanel } from '../ui';
import WeaponCategoryArt from './WeaponCategoryArt';

// Kartica ponude kita: slika kategorije, statistike, cijena i rok isporuke i dugme „Naruči“ (REQ-SW-256).
function OfferBadges({ offer, timeline }) {
  const adjustment = Number(offer.marketAdjustment ?? 0);
  return (
    <div className="weapon-card-badges">
      {isNewListing(offer, timeline) ? <Chip tone="gold">Novo</Chip> : null}
      {Math.abs(adjustment) >= 0.005 ? (
        <Chip tone={adjustment < 0 ? 'green' : 'red'} title={offer.adjustmentReason ?? ''}>{formatSignedPercent(adjustment)}</Chip>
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
          <svg className="weapon-stat-track" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={`${stat.label} ${formatInteger(stat.value)}`}>
            <rect className="bar-track" x="0" y="0" width="100" height="6" />
            <rect className="bar-fill" x="0" y="0" width={barPercent(stat.share, 1)} height="6" />
          </svg>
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
        <small>{hasStock ? `${formatInteger(offer.freeStock)} kom odmah` : 'prazno skladište'}</small>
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
    <GameButton variant="primary" className="weapon-order-button" disabled={!canRequest} title={canRequest ? undefined : 'Izaberi državu kupca u zaglavlju marketa'} aria-label={`Naruči ${offer.name}`} onClick={() => onRequest(offer)}>
      Naruči
    </GameButton>
  );
}

function WeaponOfferCard({ offer, timeline, canRequest, onRequest }) {
  const held = Number(offer.negotiationHeldUnits ?? 0);
  return (
    <GamePanel as="article" className={`weapon-card tone-${categoryTone(offer.category)} ${offer.unavailableReason ? 'is-blocked' : ''}`.trim()}>
      <div className="weapon-card-art">
        <span className="weapon-card-category">{categoryLabel(offer.category)}</span>
        <OfferBadges offer={offer} timeline={timeline} />
        <WeaponCategoryArt category={offer.category} seed={offer.id} />
      </div>
      <div className="weapon-card-body">
        <header>
          <h3 title={offer.name}>{offer.name}</h3>
          <p>{offer.companyName} · {offer.family}</p>
        </header>
        <div className="weapon-card-tags">
          <Chip>{POSITION_LABELS[offer.position] ?? offer.position}</Chip>
          <Chip>{PHASE_LABELS[offer.phase] ?? offer.phase}</Chip>
          <Chip title="Borbeni poeni po jedinici">BP {formatWeaponStat(offer.combatPoints)}</Chip>
          {held > 0 ? <Chip tone="red" title="Jedinice zadržane u otvorenim pregovorima">{formatInteger(held)} u pregovoru</Chip> : null}
        </div>
        <StatBars offer={offer} />
        <SupplyOptions offer={offer} />
        <OrderButton offer={offer} canRequest={canRequest} onRequest={onRequest} />
      </div>
    </GamePanel>
  );
}

export default WeaponOfferCard;
