import { useMemo } from 'react';
import { resolveFormationBadge } from '../../../utils/armyFormationUi';
import { resolveArmyGroupDisplayName } from '../../../utils/armyGroupNameUi';
import { formatFillWithShortage, resolveFillTone } from '../../../utils/armyNodeFormationUi';
import { listWeakestUnits } from '../../../utils/armyWeaponBriefUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { describeSymbol, resolveGroupSymbolSpec } from '../../../utils/unitSymbolUi';
import UnitSymbol from '../../units/UnitSymbol';

// Jedinice bez stabla, od najslabije popunjene (REQ-SW-1435); red je i ovdje cilj za prevlačenje naoružanja.
function WeakestUnits({ commandCenter, stackDrag = null }) {
  const { index, matchedGroupIds, selectNode, selectedNodeId, stateColor } = commandCenter;
  const units = useMemo(() => listWeakestUnits(index, matchedGroupIds), [index, matchedGroupIds]);
  return units.map(({ group, parent, fill, missing }) => {
    const id = Number(group.id);
    const isSelected = Number(selectedNodeId) === id;
    const drop = stackDrag?.resolveDropState(id) ?? 'idle';
    const badge = resolveFormationBadge(group);
    const spec = resolveGroupSymbolSpec(group, stateColor);
    return (
      <li key={id} role="treeitem" aria-selected={isSelected}>
        <div className={`army-tree-row is-weakest${isSelected ? ' is-selected' : ''}${drop === 'idle' ? '' : ` is-drop-${drop}`}`} {...(stackDrag ? stackDrag.getTreeDropProps(id) : {})}>
          <span className="army-tree-toggle is-leaf" aria-hidden="true" />
          <button type="button" className="army-tree-select" onClick={() => selectNode(id)}>
            <UnitSymbol spec={spec} size="sm" title={describeSymbol(spec)} />
            <span className="army-tree-name">{resolveArmyGroupDisplayName(group)}{parent ? <small>{resolveArmyGroupDisplayName(parent)}</small> : null}</span>
            {badge ? <span className={`army-tree-flag ${badge.tone}`} title={badge.label} aria-label={badge.label}>R</span> : null}
            <span className={`ks-inventory-fill ${fill === null ? '' : resolveFillTone(fill)}`}>{fill === null ? '—' : formatFillWithShortage(fill, missing)}</span>
            <span className="army-tree-count">{missing > 0 ? formatRoundedNumber(missing) : '—'}</span>
          </button>
        </div>
      </li>
    );
  });
}

export default WeakestUnits;
