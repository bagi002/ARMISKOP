import { useEffect, useMemo } from 'react';
import useDragScroll from '../../../hooks/useDragScroll';
import useFormationDrag from '../../../hooks/useFormationDrag';
import useTreeHover from '../../../hooks/useTreeHover';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { resolveMoveError } from '../../../utils/armyFormationMoveUi';
import { buildArmyTree, countWornStacks, measureTree, resolveEdgeStep } from '../../../utils/armyTreeUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { scrollToElement } from '../../../utils/scrollToElement';
import { GameButton } from '../../ui';
import FormationSearch from '../formations/FormationSearch';
import ArmyTreeBranch, { UnitStack } from './ArmyTreeBranch';
import ArmyTreeHover from './ArmyTreeHover';

// Stablo organizacije vojske (REQ-SW-1370): vojska, vidovi, formacije i jedinice u jednom prikazu. Izbor je isti kao u
// Spisku i na karti; prevlačenje kartice mijenja kome pripada, a prevlačenje pozadine pomjera stablo. Pretraga i filteri su iznad stabla (REQ-SW-1417).
function ArmyTree({ formations, army, isFull, isSaving, incomingByNode, stateColor, onFullChange, onMove, onCreateChild, onCreateFormation, onFocusPanel, onOpenWeapons }) {
  const { branchRows, index, mapUnits, matched, selection, total, view } = formations;
  const { dragHandlers, isDragging, scrollRef } = useDragScroll();
  const drag = useFormationDrag({ index, selection, isSaving });
  const hover = useTreeHover();
  const root = useMemo(() => buildArmyTree(branchRows), [branchRows]);
  const wornByGroup = useMemo(() => countWornStacks(army.weaponStacks), [army.weaponStacks]);
  const nodeById = useMemo(() => new Map(mapUnits.nodes.map((node) => [node.id, node])), [mapUnits.nodes]);
  const size = measureTree(root, view.collapsed);
  const reserve = army.groups.find((group) => group.isDefault) ?? null;
  const [firstMatch] = matched ?? [];
  const anchorId = [...selection.selectedIds].at(-1) ?? null;

  const show = (id, options) => scrollToElement(scrollRef.current?.querySelector(`[data-tree-row="${id}"]`), { block: 'nearest', inline: 'nearest', ...options });
  // Izbor sa karte i pogodak pretrage dolaze u vidno polje; već vidljiva kartica se ne pomjera.
  useEffect(() => { if (anchorId !== null) show(anchorId); }, [anchorId]);
  useEffect(() => { if (firstMatch !== undefined) show(firstMatch); }, [firstMatch]);
  const locate = () => {
    view.reveal([...selection.selectedIds]);
    globalThis.requestAnimationFrame?.(() => show(anchorId, { block: 'center', inline: 'center' }));
  };

  // Pri prevlačenju kartice do ivice stablo se samo pomjera, da se dođe i do formacije van ekrana.
  const scrollAtEdge = (event) => {
    if (!drag.dragIds) return;
    const box = scrollRef.current.getBoundingClientRect();
    scrollRef.current.scrollBy(resolveEdgeStep(event.clientX, box.left, box.right), resolveEdgeStep(event.clientY, box.top, box.bottom));
  };
  const resolveTopError = (ids) => resolveMoveError(index, ids, null);

  const tree = {
    drag, formations, hover, incomingByNode, isSaving, matched, nodeById, stateColor, wornByGroup,
    onCreateChild, onCreateFormation, onFocusPanel, onMove, onOpen: (id) => onOpenWeapons({ node: id })
  };
  return (
    <section className="ks-panel ks-tree-panel" aria-label="Stablo vojske">
      <div className="ks-tree-tools">
        <FormationSearch formations={formations} />
        <GameButton size="small" variant="ghost" onClick={view.expandAll}>Raširi sve</GameButton>
        <GameButton size="small" variant="ghost" onClick={view.collapseAll}>Skupi sve</GameButton>
        <GameButton size="small" variant="ghost" disabled={anchorId === null} onClick={locate}>Pronađi izabranu</GameButton>
        <GameButton size="small" aria-pressed={isFull} title={isFull ? 'Vrati stablo uz radnje i kartu (Esc)' : 'Stablo preko cijelog ekrana'} onClick={() => onFullChange(!isFull)}>{isFull ? 'Izađi iz cijelog ekrana' : 'Cijeli ekran'}</GameButton>
      </div>
      <div ref={scrollRef} className={`ks-tree-scroll${isDragging ? ' is-panning' : ''}${drag.dragIds ? ' is-moving' : ''}`} {...dragHandlers} onDragOverCapture={scrollAtEdge} onScroll={hover.active ? hover.hide : undefined}>
        <div className="ks-tree" style={{ '--tree-columns': Math.max(1, size.columns), '--tree-slots': size.slots }}>
          <div className="ks-tree-top">
            <button type="button" className={`ks-tree-army ${drag.resolveTargetClass('vrh', resolveTopError)}`} aria-pressed={selection.selectedIds.size === 0} title="Prikaži radnje cijele vojske"
              onClick={selection.clear} {...drag.getTargetProps('vrh', resolveTopError, (ids) => onMove(ids, null))}>
              <strong>{army.name}</strong>
              <span>{formatRoundedNumber(total.units.length)} jed.</span>
              <span>{formatFillWithShortage(total.fill, total.missing)}</span>
            </button>
            {reserve ? (
              <button type="button" className="ks-tree-army is-reserve" title="Otvori naoružanje u Rezervi" onClick={() => onOpenWeapons({ node: reserve.id })}>
                <strong>Rezerva</strong>
                <span>{formatRoundedNumber(reserve.totalWeaponCount ?? 0)} kom</span>
                <span aria-hidden="true">›</span>
              </button>
            ) : null}
          </div>
          {branchRows.length ? (
            <ul className="ks-tree-level is-root">
              {root.formations.map((node) => <ArmyTreeBranch key={node.row.id} node={node} tree={tree} />)}
              {root.units.length ? <li className="ks-tree-branch is-column is-loose"><p>Bez formacije</p><UnitStack units={root.units} tree={tree} /></li> : null}
            </ul>
          ) : <p className="ks-formation-empty">Vojska još nema jedinica. Napravi prvu dugmetom „Nova grupa/jedinica“.</p>}
        </div>
      </div>
      {hover.active && !drag.dragIds ? <ArmyTreeHover active={hover.active} tree={tree} /> : null}
    </section>
  );
}

export default ArmyTree;
