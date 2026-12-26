import { FAR_FROM_FORMATION_KM } from '../../../utils/armyFormationBoardUi';
import { resolveMoveError } from '../../../utils/armyFormationMoveUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { canReceive } from '../../../utils/armyTaskUi';
import { GameButton } from '../../ui';

const isAdditive = (event) => ({ additive: event.ctrlKey || event.metaKey });

// Jedna formacija uz kartu (REQ-SW-1375): boja sa karte, broj jedinica, raspon i koliko ih je daleko. Uz sačuvan izbor
// formacija koja ga može primiti nudi „Prebaci ovdje“ umjesto brojeva. unitColors: jedinice koje same drže
// prostor na karti. Jedinica bez formacije ima svoj red, sa gradom umjesto brojeva.
function FormationListRow({ row, entry, color, isNested, isOpen, unitColors, matches, drag, index, roots, selectedIds, isSaving, onToggle, onChoose, onMove }) {
  const resolveError = (ids) => resolveMoveError(index, ids, row.id);
  const isSelected = selectedIds.has(row.id);
  const members = entry ? entry.members.filter((member) => !matches || matches.members.has(member.id)) : [];
  return (
    <li className={[isNested && 'is-nested', drag.resolveTargetClass(row.id, resolveError)].filter(Boolean).join(' ')} {...drag.getTargetProps(row.id, resolveError, (ids) => onMove(ids, row.id))}>
      <div className={`ks-army-map-row${isSelected ? ' is-selected' : ''}`} {...drag.getSourceProps(row)}>
        {members.length ? (
          <button type="button" className="ks-formation-toggle" aria-expanded={isOpen} aria-label={`${isOpen ? 'Skupi' : 'Pokaži jedinice'}: ${row.name}`} onClick={onToggle}>{isOpen ? '▾' : '▸'}</button>
        ) : <span />}
        <span className="ks-army-map-color" style={color ? { background: color } : { visibility: 'hidden' }} aria-hidden="true" />
        <button type="button" className="ks-formation-pick" aria-pressed={isSelected} title={row.name} onClick={(event) => onChoose(row.id, isAdditive(event))}>{row.name}</button>
        {canReceive(index, roots, row.id) ? (
          <GameButton size="small" disabled={isSaving} aria-label={`Prebaci izbor u: ${row.name}`} onClick={() => onMove(roots, row.id)}>Prebaci ovdje</GameButton>
        ) : row.kind === 'unit' ? <span className="ks-army-map-place" title="Gdje je jedinica">{row.city || '—'}</span> : (
          <>
            <span title="Jedinica u formaciji">{row.unitCount}</span>
            <span title="Udaljenost između dvije najudaljenije jedinice">{row.range === null ? '' : formatKm(row.range)}</span>
            <span className={entry?.far ? 'is-far' : 'ui-muted'} title={`Jedinice ${FAR_FROM_FORMATION_KM} km ili više od sredine formacije`}>{entry ? entry.far : ''}</span>
          </>
        )}
      </div>
      {isOpen && members.length ? (
        <ul>
          {members.map((member) => (
            <li key={member.id} className={selectedIds.has(member.id) ? 'is-selected' : undefined} {...drag.getSourceProps({ id: member.id, kind: 'unit' })}>
              <button type="button" className="ks-formation-pick" aria-pressed={selectedIds.has(member.id)} onClick={(event) => onChoose(member.id, isAdditive(event))}>
                {unitColors?.has(member.id) ? <span className="ks-army-map-color" style={{ background: unitColors.get(member.id) }} aria-hidden="true" /> : null}{member.name}
              </button>
              <span>{member.city || '—'}</span>
              <span className={member.km >= FAR_FROM_FORMATION_KM ? 'is-far' : undefined}>{formatKm(member.km)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default FormationListRow;
