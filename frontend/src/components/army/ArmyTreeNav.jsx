import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import ArmyTreeNavItem from './ArmyTreeNavItem';

// Leva kolona pod-kartice Naoruzanje: pretraga i stablo grupa/jedinica sa izborom cvora (REQ-SW-271).
function ArmyTreeNav({ commandCenter }) {
  const { expandAll, collapseAll, index, matchedGroupIds, rootNode, selectNode, selectedNodeId, setStructureSearchTerm, structureSearchTerm } = commandCenter;
  const isRootSelected = selectedNodeId === ARMY_ROOT_NODE_ID;

  return (
    <aside className="army-tree" aria-label="Struktura vojske">
      <input
        type="search"
        className="army-tree-search"
        value={structureSearchTerm}
        placeholder="Trazi jedinicu"
        aria-label="Pretraga jedinica"
        onChange={(event) => setStructureSearchTerm(event.target.value)}
      />
      <div className="army-tree-tools">
        <span className="muted-text">{matchedGroupIds ? `${matchedGroupIds.size} pogodaka` : `${index.groups.length} cvorova`}</span>
        <button type="button" onClick={expandAll}>Rasiri</button>
        <button type="button" onClick={collapseAll}>Skupi</button>
      </div>
      <ul className="army-tree-list" role="tree">
        <li role="treeitem" aria-selected={isRootSelected}>
          <div className={`army-tree-row is-root${isRootSelected ? ' is-selected' : ''}`} style={{ '--depth': 0 }}>
            <span className="army-tree-toggle is-leaf" aria-hidden="true" />
            <button type="button" className="army-tree-select" onClick={() => selectNode(ARMY_ROOT_NODE_ID)}>
              <i className="army-tree-type is-army" aria-hidden="true" />
              <span className="army-tree-name">Cela vojska</span>
              <span className="army-tree-count">{formatRoundedNumber(rootNode.totalWeaponCount)}</span>
            </button>
          </div>
          <ul role="group">
            {index.rootGroups.map((group) => <ArmyTreeNavItem key={group.id} group={group} depth={1} commandCenter={commandCenter} />)}
          </ul>
        </li>
      </ul>
      <p className="army-tree-legend muted-text">
        <span><i className="army-tree-type is-holding" /> grupa</span>
        <span><i className="army-tree-type is-unit" /> jedinica</span>
        <span><b className="army-tree-flag is-formation">R</b> rezervni sastav</span>
      </p>
    </aside>
  );
}

export default ArmyTreeNav;
