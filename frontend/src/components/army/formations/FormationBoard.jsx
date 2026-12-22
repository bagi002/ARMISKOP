import { useMemo, useState } from 'react';
import { resolveMoveError } from '../../../utils/armyFormationMoveUi';
import { resolveSelectionRoots } from '../../../utils/armyFormationBoardUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { armyCategoryLabels } from '../../../utils/simulationArmyDetailsUi';
import { GameButton } from '../../ui';
import FormationBoardRow from './FormationBoardRow';

const COLUMNS = Object.freeze({
  position: [
    { key: 'personnel', label: 'Ljudi' },
    { key: 'fill', label: 'Popuna' },
    { key: 'missing', label: 'Fali', title: 'Komada naoružanja do pune formacije' },
    { key: 'city', label: 'Grad' },
    { key: 'distance', label: 'Do formacije', title: 'Udaljenost od težišta formacije; za formaciju je to raspon između njenih najudaljenijih jedinica' }
  ],
  supply: [{ key: 'fill', label: 'Popuna' }, ...armyCategoryLabels.map(({ value, label, short }) => ({ key: value, label: short, title: `${label}: ima / treba` }))]
});

// Spisak formacija i jedinica (REQ-SW-1361): klik bira, Ctrl dodaje, Shift bira opseg, a prevlačenje izbora na formaciju ga premješta.
function FormationBoard({ formations, army, mode, isSaving, stateColor, onMove, onOpenWeapons }) {
  const { index, mapUnits, selection, view, visibleRows } = formations;
  const [dragIds, setDragIds] = useState(null);
  const [dropId, setDropId] = useState(null);
  const columns = COLUMNS[mode];
  const reserve = army.groups.find((group) => group.isDefault) ?? null;
  const nodeById = useMemo(() => new Map(mapUnits.nodes.map((node) => [node.id, node])), [mapUnits.nodes]);
  const endDrag = () => { setDragIds(null); setDropId(null); };
  const startDrag = (event, row) => {
    const ids = selection.selectedIds.has(row.id) ? resolveSelectionRoots(index, selection.selectedIds) : [row.id];
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', ids.join(','));
    setDragIds(ids);
  };
  const canDrop = (row) => Boolean(dragIds) && !isSaving && row.group.type === 'holding' && !resolveMoveError(index, dragIds, row.id);
  const drop = (event, row) => {
    event.preventDefault();
    if (canDrop(row)) onMove(dragIds, row.id);
    endDrag();
  };

  return (
    <section className="ks-panel ks-formation-board" aria-label="Formacije i jedinice">
      <div className="ks-formation-scroll">
        <table className={`ks-formation-table is-${mode}`}>
          <thead>
            <tr>
              <th scope="col" className="is-check"><span className="visually-hidden">Izbor</span></th>
              <th scope="col">Formacija i jedinica</th>
              {columns.map((column) => <th key={column.key} scope="col" className={`is-${column.key}`} title={column.title}>{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <FormationBoardRow key={row.id} row={row} node={nodeById.get(row.id)} columns={columns} stateColor={stateColor}
                isSelected={selection.selectedIds.has(row.id)} isWithin={mapUnits.highlightIds.has(row.id)} isCollapsed={view.collapsed.has(row.id)}
                isDropTarget={dropId === row.id} isDragging={Boolean(dragIds?.includes(row.id))}
                onChoose={selection.choose} onToggle={view.toggleRow} onOpen={() => onOpenWeapons({ node: row.id })}
                onDragStart={(event) => startDrag(event, row)} onDragEnd={endDrag} onDrop={(event) => drop(event, row)}
                onDragOver={(event) => { if (canDrop(row)) { event.preventDefault(); setDropId(row.id); } else if (dropId) setDropId(null); }} />
            ))}
          </tbody>
        </table>
        {visibleRows.length ? null : <p className="ks-formation-empty">{formations.rows.length ? 'Nijedna jedinica ne odgovara filteru.' : 'Vojska još nema jedinica. Napravi prvu dugmetom „Nova grupa/jedinica“.'}</p>}
      </div>
      <footer className="ks-formation-foot">
        <span className="ui-muted">Ctrl dodaje, Shift bira niz, prevlačenje premješta</span>
        <GameButton size="small" variant="ghost" onClick={view.expandAll}>Raširi sve</GameButton>
        <GameButton size="small" variant="ghost" onClick={view.collapseAll}>Skupi sve</GameButton>
        {reserve ? (
          <GameButton size="small" variant="ghost" onClick={() => onOpenWeapons({ node: reserve.id })}>
            Rezerva: {formatRoundedNumber(reserve.totalWeaponCount ?? 0)} kom ›
          </GameButton>
        ) : null}
      </footer>
    </section>
  );
}

export default FormationBoard;
