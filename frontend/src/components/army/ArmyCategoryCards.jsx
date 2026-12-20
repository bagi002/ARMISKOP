import ArmyFillBar from './ArmyFillBar';
import GamePanel from '../ui/GamePanel';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { formatWeaponStat } from '../../utils/procurementUi';

// Sest kategorija cele vojske; klik otvara Naoruzanje filtrirano na kategoriju (REQ-SW-271).
function ArmyCategoryCards({ categories, onOpenCategory }) {
  return (
    <GamePanel className="army-card">
      <header className="army-card-head">
        <h2>Naoružanje po kategorijama</h2>
        <span className="ui-muted">klik otvara tabelu kategorije</span>
      </header>
      <div className="army-category-grid">
        {categories.map((category) => (
          <button
            key={category.key}
            type="button"
            className={`army-category-tile${category.quantity === 0 ? ' is-empty' : ''}`}
            onClick={() => onOpenCategory(category.label)}
            disabled={category.quantity === 0 && category.incoming === 0}
          >
            <span className="army-category-label">{category.label}</span>
            <strong>{formatRoundedNumber(category.quantity)} <small>kom</small></strong>
            <ArmyFillBar ratio={category.share / 100} label="Udio u poenima" showLabel={false} />
            <span className="army-category-meta">
              {formatWeaponStat(category.points)} poena · {formatRoundedNumber(category.share)}%
            </span>
            <span className="army-category-meta">
              {category.typeCount} tipova{category.incoming > 0 ? <b className="is-incoming"> · +{formatRoundedNumber(category.incoming)} na putu</b> : null}
            </span>
          </button>
        ))}
      </div>
    </GamePanel>
  );
}

export default ArmyCategoryCards;
