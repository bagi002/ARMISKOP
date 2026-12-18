import { formatRoundedNumber } from '../../../utils/displayNumber';

// Ogranicenja drzave po kategoriji, od svih izvora (KF, mirovni sporazum, UN) - REQ-SW-919.
function describeFigures(row) {
  if (row.current === null || row.current === undefined) return 'bez kupovine';
  return row.kind === 'ban' ? `zabrana (sada ${formatRoundedNumber(row.current)})` : `${formatRoundedNumber(row.current)} / ${formatRoundedNumber(row.limit)}`;
}

function ArmyCategoryRestrictions({ restrictions }) {
  if (!restrictions?.length) return null;
  return (
    <details className="armyv3-restrictions" open>
      <summary>Ogranicenja ({restrictions.length})</summary>
      <ul>
        {restrictions.map((row, index) => {
          const exceeded = row.kind === 'limit' && row.current > row.limit;
          return (
            <li key={`${row.source}-${row.category}-${index}`} className={exceeded || row.kind === 'ban' ? 'is-exceeded' : ''}>
              <strong>{row.categoryLabel}</strong>
              <span>{describeFigures(row)}</span>
              <span className="ui-muted">{row.sourceLabel}: {row.detail}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

export default ArmyCategoryRestrictions;
