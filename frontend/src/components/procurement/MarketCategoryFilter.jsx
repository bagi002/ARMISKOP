import { marketWeaponCategoryOptions } from '../../utils/simulationMarketUi';

// Kategorije u Nabavci (REQ-SW-1326, Issue #806): mirni prekidači registra sa brojem ponuda koji se prelamaju u
// novi red, bez vodoravnog skrola i šarenih ikonica. Kategorija bez ponuda ostaje vidljiva, ali nije dostupna.
function MarketCategoryFilter({ counts, value, onChange }) {
  const options = [{ value: 'all', label: 'Sve' }, ...marketWeaponCategoryOptions];
  return (
    <div className="ks-registry-filters ks-market-categories" role="group" aria-label="Kategorije naoružanja">
      {options.map((option) => {
        const count = counts[option.value] ?? 0;
        return (
          <button key={option.value} type="button" aria-pressed={value === option.value}
            disabled={option.value !== 'all' && count === 0} onClick={() => onChange(option.value)}>
            {option.label} <b>{count}</b>
          </button>
        );
      })}
    </div>
  );
}

export default MarketCategoryFilter;
