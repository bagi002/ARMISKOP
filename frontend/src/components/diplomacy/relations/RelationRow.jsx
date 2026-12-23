import { formatRelation } from '../../../utils/diplomacyUi';
import { formatEffect } from '../../../utils/embassyUi';
import { Chip } from '../../ui';
import RelationMeter from './RelationMeter';

function RelationBadges({ row }) {
  return (
    <>
      {row.atWar ? <Chip tone="red">U ratu</Chip> : null}
      {row.atWarThroughConfederation ? <Chip tone="red">Rat sa KF</Chip> : null}
      {row.isWarPartner ? <Chip tone="green">Ista strana u ratu</Chip> : null}
      {row.hasCasusBelli ? <Chip tone="red">Povod za rat</Chip> : null}
      {row.awaitingCount ? <Chip tone="gold">Čeka odgovor{row.awaitingCount > 1 ? ` ×${row.awaitingCount}` : ''}</Chip> : null}
      {row.sentCount ? <Chip tone="neutral">Poslato {row.sentCount}</Chip> : null}
      {row.confederationLabel ? <Chip tone="gold">{row.confederationLabel}</Chip> : null}
      {row.badges.map((badge) => <Chip key={badge.id} tone={badge.tone}>{badge.text}</Chip>)}
      {row.embassy ? <Chip tone="neutral">Amb. {row.embassy.level}</Chip> : null}
      {row.isNeighbor ? <Chip tone="neutral">Susjed</Chip> : null}
    </>
  );
}

function RelationTrend({ change }) {
  if (Math.abs(change) < 0.005) return <span className="rel-trend">bez promjene</span>;
  return <span className={`rel-trend ${change > 0 ? 'is-up' : 'is-down'}`}>{change > 0 ? '▲' : '▼'} {formatEffect(change)}</span>;
}

// Red drzave: cio je dugme za izbor, sve vazno se cita bez klika (REQ-SW-680).
function RelationRow({ row, selected, onSelect }) {
  return (
    <li>
      <button type="button" className={`rel-row is-${row.tone}${row.atWar ? ' is-war' : ''}`} aria-pressed={selected}
        data-state-id={row.stateId} onClick={() => onSelect(row.stateId)} style={row.color ? { '--rel-color': row.color } : undefined}>
        <span className="rel-swatch" aria-hidden="true" />
        <span className="rel-row-main">
          <span className="rel-row-name">{row.name}</span>
          <span className="rel-badges"><RelationBadges row={row} /></span>
        </span>
        <span className="rel-row-score">
          <span className="rel-value">{formatRelation(row.value)}</span>
          <RelationMeter motionKey={row.name} value={row.value} />
          <RelationTrend change={row.change} />
        </span>
      </button>
    </li>
  );
}

export default RelationRow;
