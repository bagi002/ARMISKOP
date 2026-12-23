import { useMemo } from 'react';
import useFormationDrag from '../../../hooks/useFormationDrag';
import { resolveMoveError } from '../../../utils/armyFormationMoveUi';
import { listStrengthUnits } from '../../../utils/armyPageViewsUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { armyCategoryLabels } from '../../../utils/simulationArmyDetailsUi';
import { GameButton, GameTabs } from '../../ui';
import ArmyUnitsTable from '../ArmyUnitsTable';
import FormationBoardRow from './FormationBoardRow';
import FormationSearch from './FormationSearch';

const MODES = Object.freeze([
  { key: 'position', label: 'Položaj', hint: 'Grad svake jedinice i udaljenost od njene formacije' },
  { key: 'supply', label: 'Naoružanje', hint: 'Ima / treba po vrsti naoružanja' },
  { key: 'strength', label: 'Snaga', hint: 'Jedinice po poenima, komadima i popuni; klik na zaglavlje mijenja red' }
]);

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
// Pretraga i filteri stoje iznad tabele na koju se odnose, a izbor kolona ispod nje (REQ-SW-1417).
// „Snaga“ umjesto stabla daje ravnu tabelu jedinica koja se sortira (REQ-SW-1421).
function FormationBoard({ formations, army, mode, isSaving, stateColor, onModeChange, onMove, onOpenWeapons }) {
  const { index, mapUnits, selection, view, visibleRows } = formations;
  const drag = useFormationDrag({ index, selection, isSaving });
  const isStrength = mode === 'strength';
  const columns = COLUMNS[mode] ?? [];
  const unitRows = useMemo(() => (isStrength ? listStrengthUnits(index, formations) : []), [isStrength, index, formations]);
  const reserve = army.groups.find((group) => group.isDefault) ?? null;
  const nodeById = useMemo(() => new Map(mapUnits.nodes.map((node) => [node.id, node])), [mapUnits.nodes]);
  const isDropBlocked = (row) => (ids) => (row.group.type === 'holding' ? resolveMoveError(index, ids, row.id) : 'Jedinica nema podređene.');

  return (
    <section className="ks-panel ks-formation-board" aria-label="Formacije i jedinice">
      <FormationSearch formations={formations} />
      {isStrength ? <ArmyUnitsTable units={unitRows} onOpenUnit={(id) => onOpenWeapons({ node: id })} /> : (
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
                isDropTarget={drag.dropKey === row.id} isDragging={Boolean(drag.dragIds?.includes(row.id))}
                onChoose={selection.choose} onToggle={view.toggleRow} onOpen={() => onOpenWeapons({ node: row.id })}
                dragProps={{ ...drag.getSourceProps(row), ...drag.getTargetProps(row.id, isDropBlocked(row), (ids) => onMove(ids, row.id)) }} />
            ))}
          </tbody>
        </table>
        {visibleRows.length ? null : <p className="ks-formation-empty">{formations.rows.length ? 'Nijedna jedinica ne odgovara filteru.' : 'Vojska još nema jedinica. Napravi prvu dugmetom „Nova grupa/jedinica“.'}</p>}
      </div>
      )}
      <footer className="ks-formation-foot">
        <span className="ui-muted">Kolone</span>
        <GameTabs asFilter label="Kolone spiska" tabs={MODES} activeKey={mode} onChange={onModeChange} />
        {isStrength ? null : <GameButton size="small" variant="ghost" onClick={view.expandAll}>Raširi sve</GameButton>}
        {isStrength ? null : <GameButton size="small" variant="ghost" onClick={view.collapseAll}>Skupi sve</GameButton>}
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
