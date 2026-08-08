import { formatRoundedCurrency } from '../utils/displayNumber';

function MarketWeaponPriceHint({ points, pricePerPoint, selectedCategory, autoPriceBase, manualPriceOffset }) {
  return (
    <p className="muted-text market-price-hint">
      Poeni: <strong>{Number.isFinite(points) ? points.toFixed(2) : 'N/A'}</strong>. Cena/poen:{' '}
      <strong>{Number.isFinite(pricePerPoint) ? `${pricePerPoint.toFixed(2)} EUR` : 'N/A'}</strong> (cilj{' '}
      {selectedCategory.pricePerPoint.target}, opseg {selectedCategory.pricePerPoint.min}-
      {selectedCategory.pricePerPoint.max}). Auto cena: <strong>{formatRoundedCurrency(autoPriceBase)}</strong>. Rucna korekcija:{' '}
      <strong>
        {manualPriceOffset >= 0 ? '+' : ''}
        {formatRoundedCurrency(manualPriceOffset)}
      </strong>.
    </p>
  );
}

export default MarketWeaponPriceHint;
