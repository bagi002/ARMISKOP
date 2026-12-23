import { FillBar } from '../../ui';
import UnitSymbol from '../../units/UnitSymbol';
import { formatFillWithShortage, resolveFillTone } from '../../../utils/armyNodeFormationUi';
import { resolveCardFlag } from '../../../utils/armyTreeUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { describeSymbol, resolveGroupSymbolSpec } from '../../../utils/unitSymbolUi';

// Kartica u stablu (REQ-SW-1370): simbol, naziv, popuna i oznaka samo kada nešto traži pažnju. Ostali brojevi su u okviru
// uz pokazivač. Klik radi na cijeloj kartici, a naziv je dugme za tastaturu.
function ArmyTreeCard({ row, tree, children, onCollapse = null, isCollapsed = false }) {
  const { drag, formations, hover, matched, stateColor, onOpen, onFocusPanel } = tree;
  const { selection, mapUnits } = formations;
  const { group, name, kind } = row;
  const symbol = resolveGroupSymbolSpec(group, stateColor);
  const isSelected = selection.selectedIds.has(row.id);
  const flag = resolveCardFlag(row, { wornByGroup: tree.wornByGroup, order: tree.nodeById.get(row.id) });
  const tone = resolveFillTone(row.fill);
  const className = ['ks-tree-card', `is-${kind}`, isSelected && 'is-selected', !isSelected && mapUnits.highlightIds.has(row.id) && 'is-within',
    matched && (matched.has(row.id) ? 'is-matched' : 'is-dimmed'), drag.dragIds?.includes(row.id) && 'is-dragging', flag?.tone].filter(Boolean).join(' ');
  const choose = (event) => selection.choose(row.id, { additive: event.ctrlKey || event.metaKey, range: event.shiftKey });
  const openMenu = (event) => {
    event.preventDefault();
    if (!isSelected) selection.choose(row.id);
    onFocusPanel();
  };
  return (
    <article className={className} data-tree-row={row.id} data-army-drag-source="true" onClick={choose} onDoubleClick={() => onOpen(row.id)} onContextMenu={openMenu}
      {...hover.getSourceProps(row)} {...drag.getSourceProps(row)}>
      <UnitSymbol spec={symbol} size="sm" title={describeSymbol(symbol)} />
      <strong className={`ks-tree-fill${tone ? ` is-${tone}` : ''}`}>{row.fill === null ? '—' : formatFillWithShortage(row.fill, row.missing)}</strong>
      <button type="button" className="ks-tree-name" aria-pressed={isSelected}>
        {name}
        {kind === 'unit' ? null : <small>{formatRoundedNumber(row.unitCount)} jed.</small>}
        {flag ? <em className="ks-tree-flag">{flag.label}</em> : null}
      </button>
      {onCollapse ? (
        <button type="button" className="ks-tree-toggle" aria-expanded={!isCollapsed} aria-label={`${isCollapsed ? 'Raširi' : 'Skupi'}: ${name}`}
          onClick={(event) => { event.stopPropagation(); onCollapse(row.id); }} onDoubleClick={(event) => event.stopPropagation()}>{isCollapsed ? '▸' : '▾'}</button>
      ) : null}
      {children}
      <FillBar motionKey={`stablo:${row.id}`} ratio={row.fill} tone={tone} label="Popuna" />
    </article>
  );
}

export default ArmyTreeCard;
