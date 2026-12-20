import { formatListedDate } from '../../utils/productLifecycleUi';
import { categoryLabel, formatInteger, formatMoney, formatSignedPercent, formatWeaponStat } from '../../utils/procurementUi';
import { categoryTone } from '../../utils/weaponCategoryUi';
import WeaponCategoryArt from '../market/WeaponCategoryArt';
import { GameButton } from '../ui';
import ProcurementDetailHead from './ProcurementDetailHead';

function MarketOfferDetail({ offer, timeline, status, needsArmy, onRequest, onFilterCompany, onStartTender }) {
  const hasStock = offer.freeStock > 0;
  const production = offer.canProduce && Number(offer.producibleUnits ?? offer.maxOrderQuantity) > 0;
  const facts = [
    { key: 'price', label: 'Cijena / kom', value: status.price },
    { key: 'terms', label: 'Prva isporuka', value: status.lead },
    { key: 'stock', label: 'Na stanju', value: formatInteger(offer.freeStock) },
    { key: 'maxOrder', label: 'Najviše se može naručiti', value: `${formatInteger(offer.maxOrderQuantity ?? 0)} kom` }
  ];
  return (
    <>
      <ProcurementDetailHead title={offer.name} meta={`${offer.companyName} · ${categoryLabel(offer.category)}`}
        status={status} facts={facts} actions={(
          <div className="ks-market-offer-actions">
            <GameButton size="small" variant="primary" disabled={status.blocked || needsArmy} onClick={() => onRequest(offer)}
              aria-label={`Zatraži ponudu: ${offer.name}`}>{offer.capacityFull && !status.blocked ? 'Pošalji upit' : 'Zatraži ponudu'}</GameButton>
            {onStartTender ? <GameButton size="small" variant="ghost" onClick={onStartTender}>Tender za ovu kategoriju</GameButton> : null}
          </div>
        )} />
      {status.reason ? <p className={`ks-market-reason tone-${status.tone}`}>{status.reason}</p> : null}
      {needsArmy ? <p className="ks-market-reason">Kupac nema vojsku za prijem opreme. Otvori „Vojske“ i napravi vojsku.</p> : null}
      <div className={`weapon-card-art ks-market-art tone-${categoryTone(offer.category)}`}>
        <WeaponCategoryArt category={offer.category} seed={offer.id} />
      </div>
      <dl className="ks-market-offer-facts">
        <div><dt>Sa stanja</dt><dd>{hasStock ? `${formatMoney(offer.stockPrice)} / kom · isporuka pri potpisu` : 'Nema robe na stanju'}</dd></div>
        <div><dt>Iz proizvodnje</dt><dd>{production ? `${formatMoney(offer.price)} / kom · ${offer.leadTimeTurns ?? '—'} pot.` : 'Nema raspoložive proizvodnje'}</dd></div>
        <div><dt>Korekcija cijene</dt><dd title={offer.adjustmentReason ?? undefined}>{formatSignedPercent(offer.marketAdjustment ?? 0)}</dd></div>
        <div><dt>Na tržištu od</dt><dd>{formatListedDate(offer, timeline)}</dd></div>
        <div><dt>Napad po jedinici</dt><dd>{formatWeaponStat(offer.attack)}</dd></div>
        <div><dt>Odbrana po jedinici</dt><dd>{formatWeaponStat(offer.defense)}</dd></div>
        <div><dt>Zdravlje po jedinici</dt><dd>{formatWeaponStat(offer.health)}</dd></div>
        <div><dt>Borbeni poeni po jedinici</dt><dd>{formatWeaponStat(offer.combatPoints)}</dd></div>
        <div><dt>Porodica</dt><dd>{offer.family || '—'}</dd></div>
      </dl>
      {onFilterCompany ? <GameButton size="small" variant="ghost" onClick={onFilterCompany}>Ponude kompanije {offer.companyName}</GameButton> : null}
    </>
  );
}

export default MarketOfferDetail;
