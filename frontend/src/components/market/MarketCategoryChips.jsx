import { marketWeaponCategoryOptions } from '../../utils/simulationMarketUi';
import { categoryTone } from '../../utils/weaponCategoryUi';
import WeaponCategoryArt from './WeaponCategoryArt';

// Brzi filter po kategoriji naoruzanja sa ikonicom i brojem ponuda (REQ-SW-256); filter je grupa dugmadi sa aria-pressed (REQ-SW-1050).
function MarketCategoryChips({ counts, value, onChange }) {
  return (
    <div className="market-category-chips" role="group" aria-label="Kategorije naoružanja">
      <button type="button" aria-pressed={value === 'all'} className={`market-category-chip ${value === 'all' ? 'active' : ''}`} onClick={() => onChange('all')}>
        <span className="market-chip-label">Sve</span>
        <span className="market-chip-count">{counts.all ?? 0}</span>
      </button>
      {marketWeaponCategoryOptions.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          disabled={!counts[option.value]}
          className={`market-category-chip tone-${categoryTone(option.value)} ${value === option.value ? 'active' : ''}`}
          onClick={() => onChange(option.value)}
        >
          <WeaponCategoryArt category={option.value} className="chip" />
          <span className="market-chip-label">{option.label}</span>
          <span className="market-chip-count">{counts[option.value] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}

export default MarketCategoryChips;
