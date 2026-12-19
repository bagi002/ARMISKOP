import { formatRoundedCurrency } from '../utils/displayNumber';

function MarketWeaponPriceHint({ points, price, error }) {
  return (
    <div className="ui-muted market-price-hint" aria-live="polite">
      <p>Poeni: <strong>{Number.isFinite(points) ? points.toFixed(2) : '—'}</strong>.</p>
      <p>Cijena: <strong>{price === null ? (error ? '—' : 'Obračun...') : formatRoundedCurrency(price)}</strong>.</p>
      <p>Cijena se automatski određuje prema kategoriji i trenutnim karakteristikama naoružanja.</p>
      {error ? <p className="so-note is-error">{error}</p> : null}
    </div>
  );
}

export default MarketWeaponPriceHint;
