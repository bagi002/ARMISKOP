import { formatListedDate } from '../../utils/productLifecycleUi';
import { categoryLabel, formatInteger, formatMoney, formatSignedPercent, formatStats } from '../../utils/procurementUi';
import { categoryTone } from '../../utils/weaponCategoryUi';
import WeaponCategoryArt from '../market/WeaponCategoryArt';
import { GameButton } from '../ui';
import ProcurementDetailHead from './ProcurementDetailHead';

function MarketOfferDetail({ offer, timeline, status, onRequest }) {
  const hasStock = offer.freeStock > 0;
  const production = offer.canProduce && Number(offer.maxOrderQuantity ?? offer.producibleUnits) > 0;
  const facts = [
    { key: 'price', label: 'Cijena / kom', value: status.price },
    { key: 'terms', label: 'Prva isporuka', value: status.lead },
    { key: 'stock', label: 'Na stanju', value: formatInteger(offer.freeStock) }
  ];
  return (
    <>
      <ProcurementDetailHead title={offer.name} meta={`${offer.companyName} · ${categoryLabel(offer.category)}`}
        status={status} facts={facts} actions={(
          <GameButton size="small" variant="primary" disabled={status.blocked} onClick={() => onRequest(offer)}
            aria-label={`Zatraži ponudu: ${offer.name}`}>Zatraži ponudu</GameButton>
        )} />
      {status.reason ? <p className={`ks-market-reason tone-${status.tone}`}>{status.reason}</p> : null}
      <div className={`weapon-card-art ks-market-art tone-${categoryTone(offer.category)}`}>
        <WeaponCategoryArt category={offer.category} />
      </div>
      <dl className="ks-market-offer-facts">
        <div><dt>Sa stanja</dt><dd>{hasStock ? `${formatMoney(offer.stockPrice)} / kom · isporuka pri potpisu` : 'Nema robe na stanju'}</dd></div>
        <div><dt>Iz proizvodnje</dt><dd>{production ? `${formatMoney(offer.price)} / kom · ${offer.leadTimeTurns ?? '—'} pot.` : 'Nema raspoložive proizvodnje'}</dd></div>
        <div><dt>Korekcija cijene</dt><dd title={offer.adjustmentReason ?? undefined}>{formatSignedPercent(offer.marketAdjustment ?? 0)}</dd></div>
        <div><dt>Na tržištu od</dt><dd>{formatListedDate(offer, timeline)}</dd></div>
        <div><dt>Napad / odbrana / zdravlje</dt><dd>{formatStats(offer)}</dd></div>
        <div><dt>Porodica</dt><dd>{offer.family || '—'}</dd></div>
      </dl>
    </>
  );
}

export default MarketOfferDetail;
