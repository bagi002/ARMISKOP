import { PHASE_LABELS, POSITION_LABELS, PRODUCTION_STATUS_LABELS, VARIANT_LABELS,
  categoryLabel, formatInteger, formatMoney, formatPercent, formatSignedPercent, formatStats } from '../../utils/procurementUi';
import { describeListing, formatListedDate } from '../../utils/productLifecycleUi';
import CompanyMetrics from './CompanyMetrics';

const PORTFOLIO_LABELS = { star: 'Zvezda', cash_cow: 'Stub', question: 'Upitnik', weak: 'Slab' };
const SNI_PARTS = { gap: 'Tehnoloski zaostatak', shareLoss: 'Pad udjela', marginDrop: 'Pad marze', age: 'Starost' };

function CompanyProductCard({ product, threshold, timeline }) {
  return (
    <article className="panel-card companies-product-card">
      <header className="companies-card-head">
        <div><p className="companies-eyebrow muted-text">{categoryLabel(product.category)} · {VARIANT_LABELS[product.variant] ?? product.variant}</p>
          <h4>{product.name}{product.isManual ? ' · GM' : ''}</h4></div>
        <span className="procurement-badge">{PHASE_LABELS[product.phase] ?? product.phase}</span>
      </header>
      <p className="companies-product-price"><strong>{formatMoney(product.price)}</strong><span className="muted-text"> / komad iz proizvodnje</span></p>
      <p className="muted-text companies-product-listed">Na trzistu od <strong>{formatListedDate(product, timeline)}</strong> · {describeListing(product)}</p>
      <CompanyMetrics items={[
        { label: 'Slobodno na stanju', value: formatInteger(product.freeStock) },
        { label: 'Rezervisano', value: formatInteger(product.reservedStock) },
        { label: 'Kapacitet kategorije', value: `${Number(product.unitsPerTurn ?? 0).toFixed(1)}/pot.` },
        { label: 'Prognoza prodaje', value: `${Number(product.forecast ?? 0).toFixed(1)}/pot. ${product.forecastTrend < 0 ? '↓' : product.forecastTrend > 0 ? '↑' : ''}` }
      ]} />
      <p className="companies-product-status">Proizvodnja: <strong>{PRODUCTION_STATUS_LABELS[product.productionStatus] ?? product.productionStatus}</strong></p>
      {product.unmetDemand4 > 0 ? <p className="companies-demand-note">
        <strong>Potraznja iznad ponude: {formatInteger(product.unmetDemand4)} kom.</strong>
        <span>{product.demandSignalCount} signala kupaca u 4 poteza. Agent ih uzima u obzir pri planiranju; nisu potpisane narudzbine.</span>
      </p> : null}
      <details className="companies-card-details">
        <summary>Specifikacije i poslovni pokazatelji</summary>
        <dl className="companies-product-specs">
          <div><dt>ATK / DEF / HP</dt><dd>{formatStats(product)}</dd></div>
          <div><dt>Pozicija / nivo</dt><dd>{POSITION_LABELS[product.position] ?? product.position} / {Math.round(product.level * 100)}</dd></div>
          <div><dt>Cijena sa stanja</dt><dd>{formatMoney(product.stockPrice)}</dd></div>
          <div><dt>Trosak / marza</dt><dd>{formatMoney(product.unitCost)} / {formatPercent(product.marginNow, 0)}</dd></div>
          <div><dt>Korekcija / cilj</dt><dd>{formatSignedPercent(product.marketAdjustment)} / {formatSignedPercent(product.targetAdjustment)}</dd></div>
          <div><dt>Udio / portfolio</dt><dd>{product.share === undefined ? '-' : formatPercent(product.share, 0)} / {PORTFOLIO_LABELS[product.portfolioClass] ?? '-'}</dd></div>
        </dl>
        {product.adjustmentReason ? <p className="muted-text">{product.adjustmentReason}</p> : null}
        <p>Potreba za nasljednikom: <strong>{product.sni === undefined ? '-' : formatPercent(product.sni, 0)}</strong>
          {Number(product.sni) >= threshold ? <span className="procurement-badge warning">iznad praga</span> : null}</p>
        {product.sniParts ? <p className="muted-text">{Object.entries(SNI_PARTS).map(([key, label]) => `${label}: ${formatPercent(product.sniParts[key] ?? 0, 0)}`).join(' · ')}</p> : null}
        {product.successorExists ? <p className="muted-text">Nasljednik je vec razvijen.</p> : null}
        {product.stopRecommended ? <p className="muted-text">Predlog agenta: obustava nove proizvodnje.</p> : null}
      </details>
    </article>
  );
}

export default CompanyProductCard;
