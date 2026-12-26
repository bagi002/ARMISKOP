import { PHASE_LABELS, POSITION_LABELS, PRODUCTION_STATUS_LABELS, VARIANT_LABELS,
  categoryLabel, formatInteger, formatMoney, formatPercent, formatSignedPercent, formatStats } from '../../utils/procurementUi';
import { describeListing, formatListedDate } from '../../utils/productLifecycleUi';
import { Chip, GamePanel } from '../ui';
import CompanyMetrics from './CompanyMetrics';

const PORTFOLIO_LABELS = { star: 'Zvijezda', cash_cow: 'Stub', question: 'Upitnik', weak: 'Slab' };
const SNI_PARTS = { gap: 'Tehnološki zaostatak', shareLoss: 'Pad udjela', marginDrop: 'Pad marže', age: 'Starost' };

function CompanyProductCard({ product, threshold, timeline }) {
  return (
    <GamePanel as="article" chamfered={false} className="companies-product-card">
      <header className="companies-card-head">
        <div><span className="ui-eyebrow">{categoryLabel(product.category)} · {VARIANT_LABELS[product.variant] ?? product.variant}</span>
          <h4>{product.name}{product.isManual ? ' · GM' : ''}</h4></div>
        <Chip>{PHASE_LABELS[product.phase] ?? product.phase}</Chip>
      </header>
      <p className="ui-muted companies-product-model">{[product.roleLabel, product.modelYear ? `model ${product.modelYear}.` : null, `${product.generation ?? 1}. generacija`].filter(Boolean).join(' · ')}</p>
      <p className="companies-product-price"><strong>{formatMoney(product.price)}</strong><span className="ui-muted"> / komad iz proizvodnje</span></p>
      <p className="ui-muted companies-product-listed">Na tržištu od <strong>{formatListedDate(product, timeline)}</strong> · {describeListing(product)}</p>
      <CompanyMetrics items={[
        { label: 'Slobodno na stanju', value: formatInteger(product.freeStock) },
        { label: 'Rezervisano', value: formatInteger(product.reservedStock) },
        { label: 'Kapacitet kategorije', value: `${Number(product.unitsPerTurn ?? 0).toFixed(1)}/pot.` },
        { label: 'Prognoza prodaje', value: `${Number(product.forecast ?? 0).toFixed(1)}/pot. ${product.forecastTrend < 0 ? '↓' : product.forecastTrend > 0 ? '↑' : ''}` }
      ]} />
      <p className="companies-product-status">Proizvodnja: <strong>{PRODUCTION_STATUS_LABELS[product.productionStatus] ?? product.productionStatus}</strong></p>
      {product.unmetDemand4 > 0 ? <p className="companies-demand-note">
        <strong>Potražnja iznad ponude: {formatInteger(product.unmetDemand4)} kom.</strong>
        <span>{product.demandSignalCount} signala kupaca u 4 poteza. Agent ih uzima u obzir pri planiranju; nisu potpisane narudžbine.</span>
      </p> : null}
      <details className="companies-card-details">
        <summary>Specifikacije i poslovni pokazatelji</summary>
        <dl className="companies-product-specs">
          <div><dt>ATK / DEF / HP</dt><dd>{formatStats(product)}</dd></div>
          <div><dt>Pozicija / nivo</dt><dd>{POSITION_LABELS[product.position] ?? product.position} / {Math.round(product.level * 100)}</dd></div>
          <div><dt>Cijena sa stanja</dt><dd>{formatMoney(product.stockPrice)}</dd></div>
          <div><dt>Trošak / marža</dt><dd>{formatMoney(product.unitCost)} / {formatPercent(product.marginNow, 0)}</dd></div>
          <div><dt>Korekcija / cilj</dt><dd>{formatSignedPercent(product.marketAdjustment)} / {formatSignedPercent(product.targetAdjustment)}</dd></div>
          <div><dt>Udio / portfolio</dt><dd>{product.share === undefined ? '-' : formatPercent(product.share, 0)} / {PORTFOLIO_LABELS[product.portfolioClass] ?? '-'}</dd></div>
        </dl>
        {product.adjustmentReason ? <p className="so-note">{product.adjustmentReason}</p> : null}
        <p>Potreba za nasljednikom: <strong>{product.sni === undefined ? '-' : formatPercent(product.sni, 0)}</strong>
          {Number(product.sni) >= threshold ? <Chip tone="gold">iznad praga</Chip> : null}</p>
        {product.sniParts ? <p className="so-note">{Object.entries(SNI_PARTS).map(([key, label]) => `${label}: ${formatPercent(product.sniParts[key] ?? 0, 0)}`).join(' · ')}</p> : null}
        {product.successorExists ? <p className="so-note">Nasljednik je već razvijen.</p> : null}
        {product.stopRecommended ? <p className="so-note">Predlog agenta: obustava nove proizvodnje.</p> : null}
      </details>
    </GamePanel>
  );
}

export default CompanyProductCard;
