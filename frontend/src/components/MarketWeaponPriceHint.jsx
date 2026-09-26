import { formatRoundedCurrency } from '../utils/displayNumber';

function MarketWeaponPriceHint({ points, price, error }) {
  return (
    <div className="muted-text market-price-hint" aria-live="polite">
      <p>Poeni: <strong>{Number.isFinite(points) ? points.toFixed(2) : '—'}</strong>.</p>
      <p>Cena: <strong>{price === null ? (error ? '—' : 'Obracun...') : formatRoundedCurrency(price)}</strong>.</p>
      <p>Cena se automatski odredjuje prema kategoriji i trenutnim karakteristikama naoruzanja.</p>
      {error ? <p className="form-message error">{error}</p> : null}
    </div>
  );
}

export default MarketWeaponPriceHint;
