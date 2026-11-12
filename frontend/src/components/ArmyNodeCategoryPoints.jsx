import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';
import { formatRoundedNumber } from '../utils/displayNumber';

// Zbirni poeni i komadi po kategoriji za izabrani cvor sa celim podstablom (REQ-SW-286).
function ArmyNodeCategoryPoints({ node }) {
  const totalPoints = Number(node.points ?? 0);
  const rows = armyCategoryLabels.map((category) => {
    const points = Number(node.categoryPoints?.[category.value] ?? 0);
    return {
      ...category,
      points,
      count: Number(node[category.key] ?? 0),
      share: totalPoints > 0 ? Math.round((points / totalPoints) * 1000) / 10 : 0
    };
  });

  return (
    <section className="armyv3-category-points" aria-label="Poeni po kategorijama">
      <h3>Poeni po kategorijama (zbirno sa podcvorovima)</h3>
      <div className="armyv3-category-points-grid">
        {rows.map((row) => (
          <div key={row.key} className={`armyv3-category-points-card${row.points > 0 ? '' : ' is-empty'}`}>
            <span className="armyv3-category-points-label">{row.label}</span>
            <strong>{formatRoundedNumber(row.points)} p</strong>
            <span className="armyv3-category-points-meta">
              {formatRoundedNumber(row.count)} kom · {row.share.toLocaleString('sr-RS')}%
            </span>
            <span className="armyv3-category-points-bar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, row.share)}%` }} />
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default ArmyNodeCategoryPoints;
