import { useState } from 'react';
import ArmyFillBar from './ArmyFillBar';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import ArmyTreeNavItem from './ArmyTreeNavItem';
import WeakestUnits from './weapons/WeakestUnits';
import { GameButton, GameTabs } from '../ui';

const ORDER_KEY = 'army-weapons-order';
const ORDERS = [
  { key: 'tree', label: 'Po sastavu', hint: 'Grupe i jedinice kako su raspoređene' },
  { key: 'fill', label: 'Najslabije prve', hint: 'Samo jedinice, od najslabije popunjene' }
];

function readOrder() {
  try { return globalThis.localStorage?.getItem(ORDER_KEY) === 'fill' ? 'fill' : 'tree'; } catch (_error) { return 'tree'; }
}

// Leva kolona pod-kartice Naoruzanje: pretraga, "+ Nova" i stablo grupa/jedinica sa izborom cvora;
// redovi su ciljevi za prevlacenje naoruzanja iz tabele (REQ-SW-271, REQ-SW-484). Redoslijed „Najslabije prve“ je REQ-SW-1435.
function ArmyTreeNav({ commandCenter, stackDrag = null, onCreateNode, desk }) {
  const { expandAll, collapseAll, index, matchedGroupIds, rootNode, selectNode, selectedNode, selectedNodeId, setStructureSearchTerm, structureSearchTerm } = commandCenter;
  const [order, setOrder] = useState(readOrder);
  const isByFill = Boolean(desk) && order === 'fill';
  const chooseOrder = (key) => {
    setOrder(key);
    try { globalThis.localStorage?.setItem(ORDER_KEY, key); } catch (_error) { /* izbor važi do osvježavanja */ }
  };
  const isRootSelected = selectedNodeId === ARMY_ROOT_NODE_ID;
  const createsChild = !selectedNode.isArmyRoot && selectedNode.type === 'holding' && selectedNode.canAddChild !== false;

  return (
    <aside className={`army-tree${stackDrag?.isDragging ? ' is-stack-dragging' : ''}`} aria-label="Struktura vojske">
      {desk ? <h2>Jedinice i grupe</h2> : null}
      <div className="army-tree-top">
        <input
          type="search"
          className="army-tree-search"
          value={structureSearchTerm}
          placeholder="Traži jedinicu"
          aria-label="Pretraga jedinica"
          onChange={(event) => setStructureSearchTerm(event.target.value)}
        />
        {onCreateNode ? (
          <GameButton className="army-tree-create" title={createsChild ? 'Nova grupa ili jedinica ispod izabrane grupe' : 'Nova grupa ili jedinica na korijenskom nivou vojske'} onClick={() => onCreateNode(createsChild ? selectedNode : null)}
          >
            + Nova
          </GameButton>
        ) : null}
      </div>
      {desk ? <GameTabs asFilter label="Redoslijed jedinica" tabs={ORDERS} activeKey={order} onChange={chooseOrder} /> : null}
      <div className="army-tree-tools">
        <span className="ui-muted">{matchedGroupIds ? `${matchedGroupIds.size} pogodaka` : isByFill ? `Jedinica ${index.groups.filter((group) => group.type === 'unit' && !group.isDefault).length}` : desk ? `Ukupno ${index.groups.length}` : `${index.groups.length} čvorova`}</span>
        {isByFill ? null : (
          <>
            <button type="button" onClick={expandAll}>Raširi</button>
            <button type="button" onClick={collapseAll}>Skupi</button>
          </>
        )}
      </div>
      {stackDrag?.isDragging ? <p className="army-tree-drop-hint">Pusti red na označenu grupu ili jedinicu</p> : null}
      {desk ? <p className="ks-inventory-tree-head" aria-hidden="true"><span>Popuna</span><span>{isByFill ? 'Fali' : 'Komada'}</span></p> : null}
      <ul className="army-tree-list" role="tree">
        <li role="treeitem" aria-selected={isRootSelected}>
          <div className={`army-tree-row is-root${isRootSelected ? ' is-selected' : ''}`}>
            <span className="army-tree-toggle is-leaf" aria-hidden="true" />
            <button type="button" className="army-tree-select" onClick={() => selectNode(ARMY_ROOT_NODE_ID)}>
              {desk ? null : <i className="army-tree-type is-army" aria-hidden="true" />}
              <span className="army-tree-name">Cijela vojska</span>
              {isByFill ? null : <span className="army-tree-count">{formatRoundedNumber(rootNode.totalWeaponCount)}</span>}
            </button>
          </div>
          <ul role="group">
            {index.rootGroups.filter((group) => !isByFill || group.isDefault).map((group) => <ArmyTreeNavItem key={group.id} group={group} depth={1} desk={desk} hideCount={isByFill} commandCenter={commandCenter} stackDrag={stackDrag} />)}
            {isByFill ? <WeakestUnits commandCenter={commandCenter} stackDrag={stackDrag} /> : null}
          </ul>
        </li>
      </ul>
      {desk ? null : <p className="army-tree-legend ui-muted">
        <span><i className="army-tree-type is-holding" /> grupa</span>
        <span><i className="army-tree-type is-unit" /> jedinica</span>
        <span><b className="army-tree-flag is-formation">R</b> rezervni sastav</span>
        <span><ArmyFillBar ratio={0.6} showLabel={false} className="army-tree-fill-indicator" /> popunjenost</span>
      </p>}
    </aside>
  );
}

export default ArmyTreeNav;
