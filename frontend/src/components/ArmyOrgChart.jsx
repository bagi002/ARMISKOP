import { useLayoutEffect, useState } from 'react';
import GamePanel from './ui/GamePanel';
import ArmyNodeCategoryCounts from './ArmyNodeCategoryCounts';
import ArmyOrgChartNode from './ArmyOrgChartNode';
import useDragScroll from '../hooks/useDragScroll';
import useArmyTreeDragAndDrop from '../hooks/useArmyTreeDragAndDrop';
import { ARMY_ROOT_NODE_ID } from '../utils/armyCommandCenterUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { GameButton } from './ui';


function resolveArmyRootClassName(isSelected, dropTargetState) {
  const classNames = ['armyv3-node', 'is-army'];

  if (isSelected) {
    classNames.push('is-selected');
  }

  if (dropTargetState !== 'idle') {
    classNames.push(`is-drop-${dropTargetState}`);
  }

  return classNames.join(' ');
}

// Desni klik na karticu poziva onNodeMenu: bira cvor i fokusira panel izabrane jedinice (REQ-SW-957).
function nodeMenuHandler(onNodeMenu, nodeId) {
  if (!onNodeMenu) return undefined;
  return (event) => {
    event.preventDefault();
    onNodeMenu(nodeId);
  };
}

function ArmyOrgChart({ commandCenter, incomingByNode, isSaving, onCreateRootGroup, onMoveGroup, onOpenNode, onNodeMenu, hasLocate }) {
  const {
    collapseAll,
    expandAll,
    index,
    matchedGroupIds,
    rootNode,
    revealNode,
    selectNode,
    selectedNodeId,
    setStructureSearchTerm,
    structureSearchTerm
  } = commandCenter;

  const { dragHandlers, isDragging, scrollRef } = useDragScroll();
  const dragAndDrop = useArmyTreeDragAndDrop({ disabled: isSaving, index, onMoveGroup });
  const [locating, setLocating] = useState(false);
  useLayoutEffect(() => {
    if (!locating) return;
    const chart = scrollRef.current;
    const node = chart?.querySelector('[aria-pressed="true"].armyv3-node-select');
    if (!node) return;
    const area = chart.getBoundingClientRect();
    const target = node.getBoundingClientRect();
    chart.scrollBy(target.left - area.left - (area.width - target.width) / 2,
      target.top - area.top - (area.height - target.height) / 2);
    node.focus({ preventScroll: true });
    setLocating(false);
  }, [locating, commandCenter.expandedGroupIds, scrollRef]);

  const isRootSelected = selectedNodeId === ARMY_ROOT_NODE_ID;
  const rootDropTargetState = dragAndDrop.resolveDropTargetState(ARMY_ROOT_NODE_ID);

  return (
    <GamePanel main className="armyv3-chart-card" aria-label={hasLocate ? 'Borbeni raspored' : undefined}>
      <header className="armyv3-chart-head">
        {!hasLocate ? <div className="armyv3-chart-title">
          <h2 className="ui-title">Borbeni raspored</h2>
          <p className="ui-muted armyv3-chart-hint">
            {matchedGroupIds
              ? `Pogodaka u strukturi: ${formatRoundedNumber(matchedGroupIds.size)} (označeni su u dijagramu)`
              : 'Klik bira jedinicu · dvoklik otvara naoružanje · prevlačenje kartice premješta grupu · prevlačenje pozadine pomjera dijagram'}
          </p>
        </div> : null}

        <div className="armyv3-chart-tools">
          <input
            type="search"
            className="armyv3-chart-search"
            value={structureSearchTerm}
            placeholder="Pretraži grupu ili jedinicu"
            aria-label="Pretraga strukture vojske"
            onChange={(event) => setStructureSearchTerm(event.target.value)}
          />
          <GameButton size="small" variant="ghost" onClick={expandAll}>
            Raširi sve
          </GameButton>
          <GameButton size="small" variant="ghost" onClick={collapseAll}>
            Skupi sve
          </GameButton>
          {hasLocate ? <GameButton size="small" variant="ghost" onClick={() => {
            revealNode(selectedNodeId);
            setLocating(true);
          }}>Pronađi izabranu</GameButton> : null}
          <GameButton size="small" variant="secondary" onClick={onCreateRootGroup}>
            Nova grupa/jedinica
          </GameButton>
        </div>
        {hasLocate && matchedGroupIds ? <p className="armyv3-chart-hint" role="status">{formatRoundedNumber(matchedGroupIds.size)} pogodaka u rasporedu</p> : null}
      </header>

      <div
        ref={scrollRef}
        className={`armyv3-chart-scroll${isDragging ? ' is-dragging' : ''}${dragAndDrop.draggedGroupId !== null ? ' is-node-dragging' : ''}`}
        {...dragHandlers}
      >
        <div className="armyv3-chart">
          <ul className="armyv3-chart-level armyv3-chart-top">
            <li>
              <article
                className={resolveArmyRootClassName(isRootSelected, rootDropTargetState)}
                {...dragAndDrop.getDropTargetProps(ARMY_ROOT_NODE_ID)}
              >
                <button
                  type="button"
                  className="armyv3-node-select"
                  aria-pressed={isRootSelected}
                  onClick={() => selectNode(ARMY_ROOT_NODE_ID)}
                  onDoubleClick={onOpenNode ? () => onOpenNode(ARMY_ROOT_NODE_ID) : undefined}
                  onContextMenu={nodeMenuHandler(onNodeMenu, ARMY_ROOT_NODE_ID)}
                >
                  <span className="armyv3-node-title">
                    <strong>{rootNode.name}</strong>
                    <span className="state-badge confederation">Cijela vojska</span>
                  </span>

                  <span className="armyv3-node-headline">
                    <span>
                      <em>Ukupno</em>
                      <strong>{formatRoundedNumber(rootNode.totalWeaponCount)}</strong>
                    </span>
                    <span>
                      <em>Poeni</em>
                      <strong>{formatRoundedNumber(rootNode.points)}</strong>
                    </span>
                    <span>
                      <em>Čvorova</em>
                      <strong>{formatRoundedNumber(index.groups.length)}</strong>
                    </span>
                  </span>

                  <ArmyNodeCategoryCounts node={rootNode} nodeKey="army" incoming={incomingByNode?.get(ARMY_ROOT_NODE_ID)} />
                </button>
              </article>

              {index.rootGroups.length > 0 ? (
                <ul className="armyv3-chart-level">
                  {index.rootGroups.map((group) => (
                    <ArmyOrgChartNode
                      key={group.id}
                      group={group}
                      commandCenter={commandCenter}
                      incomingByNode={incomingByNode}
                      dragAndDrop={dragAndDrop}
                      onOpenNode={onOpenNode}
                      onNodeMenu={onNodeMenu}
                    />
                  ))}
                </ul>
              ) : null}
            </li>
          </ul>
        </div>
      </div>

      {index.rootGroups.length === 0 ? (
        <p className="ui-muted armyv3-chart-empty">
          Vojska trenutno nema grupa. Prvu grupu ili jedinicu napravi dugmetom „Nova grupa/jedinica“.
        </p>
      ) : null}
    </GamePanel>
  );
}

export default ArmyOrgChart;
