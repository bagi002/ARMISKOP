import ArmyOrgChartNode from './ArmyOrgChartNode';
import useDragScroll from '../hooks/useDragScroll';
import useArmyTreeDragAndDrop from '../hooks/useArmyTreeDragAndDrop';
import { ARMY_ROOT_NODE_ID } from '../utils/armyCommandCenterUi';
import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';
import { formatRoundedNumber } from '../utils/displayNumber';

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

function ArmyOrgChart({ commandCenter, isSaving, onCreateRootGroup, onMoveGroup }) {
  const {
    collapseAll,
    expandAll,
    index,
    matchedGroupIds,
    rootNode,
    selectNode,
    selectedNodeId,
    setStructureSearchTerm,
    structureSearchTerm
  } = commandCenter;

  const { dragHandlers, isDragging, scrollRef } = useDragScroll();
  const dragAndDrop = useArmyTreeDragAndDrop({ disabled: isSaving, index, onMoveGroup });
  const isRootSelected = selectedNodeId === ARMY_ROOT_NODE_ID;
  const rootDropTargetState = dragAndDrop.resolveDropTargetState(ARMY_ROOT_NODE_ID);

  return (
    <section className="panel-card armyv3-chart-card">
      <header className="armyv3-chart-head">
        <div className="armyv3-chart-title">
          <h2>Borbeni raspored</h2>
          <p className="muted-text">
            Klik na cvor bira grupu ili jedinicu; naoruzanje izabranog cvora prikazuje se u tabeli ispod dijagrama.
          </p>
        </div>

        <div className="armyv3-chart-tools">
          <input
            type="search"
            className="armyv3-chart-search"
            value={structureSearchTerm}
            placeholder="Pretrazi grupu ili jedinicu"
            aria-label="Pretraga strukture vojske"
            onChange={(event) => setStructureSearchTerm(event.target.value)}
          />
          <button type="button" className="button ghost" onClick={expandAll}>
            Rasiri sve
          </button>
          <button type="button" className="button ghost" onClick={collapseAll}>
            Skupi sve
          </button>
          <button type="button" className="button primary" onClick={onCreateRootGroup}>
            Nova grupa/jedinica
          </button>
        </div>
      </header>

      <p className="muted-text armyv3-chart-hint">
        {matchedGroupIds
          ? `Pogodaka u strukturi: ${formatRoundedNumber(matchedGroupIds.size)} (oznaceni su u dijagramu)`
          : 'Prevuci karticu na holding grupu ili "Cela vojska" za premestanje; praznu povrsinu prevuci za pomeranje dijagrama.'}
      </p>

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
                >
                  <span className="armyv3-node-title">
                    <strong>{rootNode.name}</strong>
                    <span className="state-badge confederation">Cela vojska</span>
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
                      <em>Cvorova</em>
                      <strong>{formatRoundedNumber(index.groups.length)}</strong>
                    </span>
                  </span>

                  <span className="armyv3-node-categories" role="note">
                    <span className="armyv3-node-categories-title">Naoruzanje po kategorijama</span>
                    {armyCategoryLabels.map((category) => (
                      <span key={`army-${category.key}`} className="armyv3-node-category" title={category.label}>
                        <em>{category.short}</em>
                        <strong>{formatRoundedNumber(rootNode[category.key] ?? 0)}</strong>
                      </span>
                    ))}
                  </span>
                </button>
              </article>

              {index.rootGroups.length > 0 ? (
                <ul className="armyv3-chart-level">
                  {index.rootGroups.map((group) => (
                    <ArmyOrgChartNode
                      key={group.id}
                      group={group}
                      commandCenter={commandCenter}
                      dragAndDrop={dragAndDrop}
                    />
                  ))}
                </ul>
              ) : null}
            </li>
          </ul>
        </div>
      </div>

      {index.rootGroups.length === 0 ? (
        <p className="muted-text armyv3-chart-empty">
          Vojska trenutno nema grupa. Kreiraj prvu grupu ili jedinicu preko akcije "Nova grupa/jedinica".
        </p>
      ) : null}
    </section>
  );
}

export default ArmyOrgChart;
