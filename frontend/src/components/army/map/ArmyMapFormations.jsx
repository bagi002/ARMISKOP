import useFormationDrag from '../../../hooks/useFormationDrag';
import { FAR_FROM_FORMATION_KM } from '../../../utils/armyFormationBoardUi';
import { resolveMoveError } from '../../../utils/armyFormationMoveUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { countFar } from '../../../utils/armyLayoutUi';
import { GameButton } from '../../ui';

const EMPTY = Object.freeze({ members: [], range: null, far: 0 });
const change = (from, to) => (from === to ? from : `${from} → ${to}`);

// Zaglavlje kaže koliko je vojska razvučena; sve što traži pažnju je u spisku ispod.
function describeSpread(before) {
  const far = countFar(before);
  const total = before.reduce((sum, entry) => sum + entry.members.length, 0);
  return far ? `Daleko od svoje formacije (${FAR_FROM_FORMATION_KM} km i više): ${far} od ${total}` : 'Sve je blizu svoje formacije.';
}

// Spisak formacija uz kartu (REQ-SW-1375): boja sa karte, broj podređenih, raspon i koliko ih je daleko. Izabrana formacija
// pokazuje svoje jedinice, a uz izbor svaka moguća formacija nudi „Prebaci ovdje“; jedinica se može i prevući.
function ArmyMapFormations({ formations, before, after, isUnits, isSaving, isLocked = false, onMove }) {
  const { branchRows, index, mapUnits, selection, summary } = formations;
  const drag = useFormationDrag({ index, selection, isSaving });
  const now = new Map(before.map((entry) => [entry.id, entry]));
  const next = new Map((after ?? []).map((entry) => [entry.id, entry]));
  const { roots } = summary;
  const shown = branchRows.filter((row) => row.kind === 'formation');
  const top = Math.min(...shown.map((row) => row.depth));
  return (
    <section className="ks-panel ks-army-map-list" aria-label="Formacije na karti">
      <header>
        <h2>Formacije</h2>
        <p>{describeSpread(before)}</p>
      </header>
      <ul>
        {shown.map((row) => {
          const entry = now.get(row.id) ?? EMPTY;
          const future = next.get(row.id) ?? entry;
          const isOpen = selection.selectedIds.has(row.id) || entry.members.some((member) => mapUnits.highlightIds.has(member.id));
          const resolveError = (ids) => resolveMoveError(index, ids, row.id);
          const canReceive = !isLocked && roots.length > 0 && !resolveError(roots);
          return (
            <li key={row.id} className={[row.depth > top && 'is-nested', isOpen && 'is-open', drag.resolveTargetClass(row.id, resolveError)].filter(Boolean).join(' ')}
              {...drag.getTargetProps(row.id, resolveError, (ids) => onMove(ids, row.id))}>
              <div className={`ks-army-map-row${selection.selectedIds.has(row.id) ? ' is-selected' : ''}`} {...drag.getSourceProps(row)}>
                <span className="ks-army-map-color" style={now.has(row.id) ? { background: entry.color } : { visibility: 'hidden' }} aria-hidden="true" />
                <button type="button" className="ks-formation-pick" aria-pressed={selection.selectedIds.has(row.id)} title={row.name}
                  onClick={(event) => selection.choose(row.id, { additive: event.ctrlKey || event.metaKey })}>{row.name}</button>
                {canReceive ? (
                  <GameButton size="small" disabled={isSaving} aria-label={`Prebaci izbor u: ${row.name}`} onClick={() => onMove(roots, row.id)}>Prebaci ovdje</GameButton>
                ) : !now.has(row.id) ? <span className="is-total">{row.unitCount} jed.</span> : (
                  <>
                    <span title="Podređenih na karti">{change(entry.members.length, future.members.length)} {isUnits ? 'jed.' : 'form.'}</span>
                    <span title="Udaljenost između dvije najudaljenije jedinice">{change(formatKm(entry.range), formatKm(future.range))}</span>
                    <span className={future.far ? 'is-far' : 'ui-muted'} title={`Podređeni ${FAR_FROM_FORMATION_KM} km ili više od sredine formacije`}>{change(entry.far, future.far)} daleko</span>
                  </>
                )}
              </div>
              {isOpen ? (
                <ul>
                  {entry.members.map((member) => (
                    <li key={member.id} className={selection.selectedIds.has(member.id) ? 'is-selected' : undefined} {...drag.getSourceProps({ id: member.id, kind: 'unit' })}>
                      <button type="button" className="ks-formation-pick" aria-pressed={selection.selectedIds.has(member.id)}
                        onClick={(event) => selection.choose(member.id, { additive: event.ctrlKey || event.metaKey })}>{member.name}</button>
                      <span>{member.city || '—'}</span>
                      <span className={member.km >= FAR_FROM_FORMATION_KM ? 'is-far' : undefined}>{formatKm(member.km)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default ArmyMapFormations;
