import { formatRoundedNumber } from '../../utils/displayNumber';

// Sest kategorija cele vojske; klik otvara Naoruzanje filtrirano na kategoriju (REQ-SW-271).
function ArmyCategoryCards({ categories, onOpenCategory }) {
  return (
    <section className="panel-card army-card">
      <header className="army-card-head">
        <h2>Naoruzanje po kategorijama</h2>
        <span className="muted-text">klik otvara tabelu kategorije</span>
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
            <span className="army-category-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, category.share)}%` }} /></span>
            <span className="army-category-meta">
              {formatRoundedNumber(category.points)} poena · {formatRoundedNumber(category.share)}%
            </span>
            <span className="army-category-meta">
              {category.typeCount} tipova{category.incoming > 0 ? <b className="is-incoming"> · +{formatRoundedNumber(category.incoming)} na putu</b> : null}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default ArmyCategoryCards;
