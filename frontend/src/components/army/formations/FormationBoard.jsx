import { useMemo } from 'react';
import useFormationDrag from '../../../hooks/useFormationDrag';
import { resolveMoveError } from '../../../utils/armyFormationMoveUi';
import { nextSort } from '../../../utils/armyBoardSortUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { armyCategoryLabels } from '../../../utils/simulationArmyDetailsUi';
import { GameButton, GameTabs } from '../../ui';
import FormationBoardRow from './FormationBoardRow';
import FormationSearch from './FormationSearch';

const MODES = Object.freeze([
  { key: 'position', label: 'Položaj', hint: 'Grad svake jedinice i udaljenost od njene formacije' },
  { key: 'supply', label: 'Naoružanje', hint: 'Ima / treba po vrsti naoružanja' }
]);

const COLUMNS = Object.freeze({
  position: [
    { key: 'personnel', label: 'Ljudi' },
    { key: 'fill', label: 'Popuna' },
    { key: 'missing', label: 'Fali', title: 'Komada naoružanja do pune formacije' },
    { key: 'city', label: 'Grad' },
    { key: 'distance', label: 'Do formacije', title: 'Udaljenost od težišta formacije; za formaciju je to raspon između njenih najudaljenijih jedinica' }
  ],
  supply: [
    { key: 'fill', label: 'Popuna' },
    ...armyCategoryLabels.map(({ value, label, short }) => ({ key: value, label: short, title: `${label}: ima / treba` })),
    { key: 'weapons', label: 'Komada', title: 'Svi komadi naoružanja' },
    { key: 'points', label: 'Poeni', title: 'Borbeni poeni' }
  ]
});

// Klik na zaglavlje reda jedinice po toj koloni (REQ-SW-1418); treći klik vraća formacije.
function SortHead({ column, sort, onSort, className }) {
  const direction = sort?.key === column.key ? sort.direction : null;
  return (
    <th scope="col" className={className} title={column.title} aria-sort={direction ? `${direction}ending` : undefined}>
      <button type="button" className="ks-formation-sort" onClick={() => onSort(nextSort(sort, column.key))}>{column.label}{direction ? <span aria-hidden="true">{direction === 'asc' ? ' ▴' : ' ▾'}</span> : null}</button>
    </th>
  );
}

// Spisak formacija i jedinica (REQ-SW-1361): klik bira, Ctrl dodaje, Shift bira opseg, a prevlačenje izbora na formaciju ga premješta.
// Pretraga i filteri stoje iznad tabele na koju se odnose, a izbor kolona ispod nje (REQ-SW-1417).
function FormationBoard({ formations, army, mode, isSaving, stateColor, onModeChange, onMove, onOpenWeapons }) {
  const { index, mapUnits, selection, view, visibleRows } = formations;
  const drag = useFormationDrag({ index, selection, isSaving });
  const columns = COLUMNS[mode];
  const reserve = army.groups.find((group) => group.isDefault) ?? null;
  const nodeById = useMemo(() => new Map(mapUnits.nodes.map((node) => [node.id, node])), [mapUnits.nodes]);
  const isDropBlocked = (row) => (ids) => (row.group.type === 'holding' ? resolveMoveError(index, ids, row.id) : 'Jedinica nema podređene.');

  return (
    <section className="ks-panel ks-formation-board" aria-label="Formacije i jedinice">
      <FormationSearch formations={formations} />
      <div className="ks-formation-scroll">
        <table className={`ks-formation-table is-${mode}`}>
          <thead>
            <tr>
              <th scope="col" className="is-check"><span className="visually-hidden">Izbor</span></th>
              <SortHead column={{ key: 'name', label: view.sort ? 'Jedinica' : 'Formacija i jedinica' }} sort={view.sort} onSort={view.setSort} />
              {columns.map((column) => <SortHead key={column.key} column={column} sort={view.sort} onSort={view.setSort} className={`is-${column.key}`} />)}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <FormationBoardRow key={row.id} row={row} node={nodeById.get(row.id)} columns={columns} stateColor={stateColor}
                isSelected={selection.selectedIds.has(row.id)} isWithin={mapUnits.highlightIds.has(row.id)} isCollapsed={view.collapsed.has(row.id)}
                isDropTarget={drag.dropKey === row.id} isDragging={Boolean(drag.dragIds?.includes(row.id))}
                onChoose={selection.choose} onToggle={view.toggleRow} onOpen={() => onOpenWeapons({ node: row.id })}
                dragProps={{ ...drag.getSourceProps(row), ...drag.getTargetProps(row.id, isDropBlocked(row), (ids) => onMove(ids, row.id)) }} />
            ))}
          </tbody>
        </table>
        {visibleRows.length ? null : <p className="ks-formation-empty">{formations.rows.length ? 'Nijedna jedinica ne odgovara filteru.' : 'Vojska još nema jedinica. Napravi prvu dugmetom „Nova grupa/jedinica“.'}</p>}
      </div>
      <footer className="ks-formation-foot">
        <span className="ui-muted">Kolone</span>
        <GameTabs asFilter label="Kolone spiska" tabs={MODES} activeKey={mode} onChange={onModeChange} />
        {view.sort ? <GameButton size="small" onClick={() => view.setSort(null)}>Vrati formacije</GameButton> : (
          <>
            <GameButton size="small" variant="ghost" onClick={view.expandAll}>Raširi sve</GameButton>
            <GameButton size="small" variant="ghost" onClick={view.collapseAll}>Skupi sve</GameButton>
          </>
        )}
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
