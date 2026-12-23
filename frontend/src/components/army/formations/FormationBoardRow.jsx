import { FAR_FROM_FORMATION_KM } from '../../../utils/armyFormationBoardUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { resolveFormationBadge } from '../../../utils/armyFormationUi';
import { formatFillWithShortage, resolveFillTone } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { describeUnitOrder, isOnTheWay } from '../../../utils/mapUnitOrdersUi';
import { describeSymbol, resolveGroupSymbolSpec } from '../../../utils/unitSymbolUi';
import UnitSymbol from '../../units/UnitSymbol';
import { FillBar } from '../../ui';

function FillCell({ row }) {
  if (row.fill === null) return '—';
  return <span className="ks-formation-fill"><FillBar motionKey={`formacija:${row.id}`} ratio={row.fill} tone={resolveFillTone(row.fill)} label="Popuna" /><span>{formatFillWithShortage(row.fill, row.missing)}</span></span>;
}

function DistanceCell({ row }) {
  if (row.kind === 'branch') return '—';
  if (row.kind === 'formation') return row.range === null ? '—' : <span title="Raspon formacije">raspon {formatKm(row.range)}</span>;
  if (row.distance === null) return '—';
  const isFar = row.distance >= FAR_FROM_FORMATION_KM;
  return <span className={isFar ? 'is-far' : undefined} title={isFar ? 'Daleko od svoje formacije' : undefined}>{formatKm(row.distance)}</span>;
}

function SupplyCell({ entry }) {
  if (!entry || (!entry.maximum && !entry.current)) return <span className="ui-muted">—</span>;
  return <span className={entry.missing > 0 ? 'is-short' : undefined}>{formatRoundedNumber(entry.current)}/{formatRoundedNumber(entry.maximum)}</span>;
}

const CELLS = Object.freeze({
  personnel: (row) => formatRoundedNumber(row.personnel),
  fill: (row) => <FillCell row={row} />,
  missing: (row) => (row.missing > 0 ? <span className="is-short">{formatRoundedNumber(row.missing)}</span> : '0'),
  city: (row) => (row.kind === 'branch' ? '—' : row.city || '—'),
  distance: (row) => <DistanceCell row={row} />,
  weapons: (row) => formatRoundedNumber(row.weapons),
  points: (row) => formatRoundedNumber(row.points)
});

// Jedan red spiska (REQ-SW-1361): kvadratić dodaje u izbor, naziv bira, strelica skuplja formaciju.
function FormationBoardRow({
  row, node, columns, stateColor, isSelected, isWithin, isCollapsed, isDropTarget, isDragging, onChoose, onToggle, onOpen, dragProps
}) {
  const { group, name } = row;
  const symbol = resolveGroupSymbolSpec(group, stateColor);
  const badge = resolveFormationBadge(group);
  const choose = (event) => onChoose(row.id, { additive: event.ctrlKey || event.metaKey, range: event.shiftKey });
  const className = [`is-${row.kind}`, isSelected && 'is-selected', !isSelected && isWithin && 'is-within', isDropTarget && 'is-drop', isDragging && 'is-dragging'].filter(Boolean).join(' ');
  return (
    <tr className={className} aria-selected={isSelected} onClick={choose} onDoubleClick={onOpen} {...dragProps}>
      <td className="is-check" onClick={(event) => event.stopPropagation()}>
        <input type="checkbox" checked={isSelected} aria-label={`Izaberi: ${name}`} onChange={(event) => onChoose(row.id, { additive: true, range: Boolean(event.nativeEvent?.shiftKey) })} />
      </td>
      <th scope="row">
        <span className={`ks-formation-name depth-${Math.min(row.depth, 4)}`}>
          {row.childCount > 0 ? (
            <button type="button" className="ks-formation-toggle" aria-expanded={!isCollapsed} aria-label={`${isCollapsed ? 'Raširi' : 'Skupi'}: ${name}`}
              onClick={(event) => { event.stopPropagation(); onToggle(row.id); }}>{isCollapsed ? '▸' : '▾'}</button>
          ) : <span className="ks-formation-toggle" aria-hidden="true" />}
          <UnitSymbol spec={symbol} size="sm" title={describeSymbol(symbol)} />
          <button type="button" className="ks-formation-pick" title={`${name} · dvoklik otvara naoružanje`}>{name}</button>
          {row.parentName ? <span className="ui-muted">{row.parentName}</span> : null}
          {row.kind === 'unit' ? null : <span className="ui-muted">{formatRoundedNumber(row.unitCount)} jed.</span>}
          {group.engagedBattleId != null ? <span className="ks-formation-tag is-battle">u bici</span> : null}
          {isOnTheWay(node) ? <span className="ks-formation-tag" title={describeUnitOrder(node)}>na putu</span> : null}
          {badge && Number(group.zoneOwnerGroupId ?? group.id) === row.id ? <span className="ks-formation-tag" title={badge.label}>rezervni</span> : null}
        </span>
      </th>
      {columns.map(({ key }) => <td key={key} className={`is-${key}`}>{CELLS[key] ? CELLS[key](row) : <SupplyCell entry={row.supply.get(key)} />}</td>)}
    </tr>
  );
}

export default FormationBoardRow;
