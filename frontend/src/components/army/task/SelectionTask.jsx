import { FAR_FROM_FORMATION_KM, describeSelection } from '../../../utils/armyFormationBoardUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { resolveArmyGroupDisplayName } from '../../../utils/armyGroupNameUi';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { sizeOfArea } from '../../../utils/armyMapAreasUi';
import { listMainActions, listTaskMembers } from '../../../utils/armyTaskUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';
import KomandaSymbol from '../../komanda/KomandaSymbol';
import { GameButton } from '../../ui';
import SelectionPosition from '../formations/SelectionPosition';
import SelectionSupply from '../formations/SelectionSupply';
import TaskFacts from './TaskFacts';
import TaskPanel from './TaskPanel';

// Kome izbor pripada; za više grupa samo ako su sve iz iste formacije. Nadređena formacija se bira klikom, a uz jednu formaciju
// na karti stoji i koliki prostor sada drži (REQ-SW-1432).
function SelectionNote({ index, roots, territory, cellKm2, onChoose }) {
  const parents = new Set(roots.map((id) => index.groupsById.get(id).parentGroupId ?? null));
  const parent = parents.size === 1 ? index.groupsById.get(Number([...parents][0])) : null;
  const size = roots.length === 1 ? sizeOfArea(territory, roots[0], cellKm2) : null;
  return (
    <>
      {parent ? <>u sastavu: <button type="button" className="ks-formation-pick" onClick={() => onChoose(Number(parent.id))}>{resolveArmyGroupDisplayName(parent)}</button></> : parents.size > 1 ? 'iz više formacija' : 'na vrhu vojske'}
      {size ? <> · drži <strong>{formatRoundedNumber(size)} km²</strong></> : null}
    </>
  );
}

// Izbor (REQ-SW-1361, REQ-SW-1417): zbir, tri glavne radnje sa ostalima u „Još“, pa podređeni, kretanje i popuna.
function SelectionTask({ work, area, commandCenter, isMap, isSaving, onArea, onBatch, onCenter, onTargetOrder, onOpenWeapons, onOpenProcurement }) {
  const { formations } = work;
  const { index, mapState, mapUnits, rows, selection, summary } = formations;
  const { roots } = summary;
  const isSingle = roots.length === 1 && Number(commandCenter.selectedNodeId) === roots[0];
  const actions = listMainActions({ index, roots, rows, area, hasMap: Boolean(mapState.record.map) });
  const blocked = actions.filter(({ error }) => error);
  const members = listTaskMembers(rows, roots);
  const start = { move: () => work.open('move'), create: () => work.open('create'), area: onArea };
  return (
    <TaskPanel ref={work.panelRef} task="selection" className="ks-formation-selection" label="Izabrane jedinice" title={describeSelection(index, roots)} note={<SelectionNote index={index} roots={roots} territory={isMap ? formations.territory : null} cellKm2={mapState.record.map?.cellKm2} onChoose={selection.choose} />}
      backLabel={work.backLabel} onBack={work.back} aside={isMap ? <GameButton size="small" variant="ghost" onClick={selection.clear}>Poništi izbor</GameButton> : null}>
      <TaskFacts facts={[
        summary.units.length === 1 && roots.length === 1 && !members.length ? null : ['Jedinica', formatRoundedNumber(summary.units.length)],
        ['Ljudi', formatRoundedNumber(summary.personnel)], ['Popuna', formatFillWithShortage(summary.fill, summary.missing)], ['Poeni', formatWeaponStat(summary.points)],
        summary.units.length > 1 ? ['Raspon', formatKm(summary.range)] : null
      ]} />
      <div className="ks-task-main" role="group" aria-label="Radnje za izbor">
        {actions.map(({ key, symbol, label, hint, note, error }) => (
          <button key={key} type="button" disabled={isSaving || Boolean(error)} title={error || hint} onClick={start[key]}>
            <KomandaSymbol name={symbol} /><strong>{label}</strong>{note ? <small>{note}</small> : null}
          </button>
        ))}
        <button type="button" className="is-more" title="Izmjena, rezervni sastav, naoružanje, prebacivanje i ukidanje" onClick={() => work.open('more')}><KomandaSymbol name="jos" /><strong>Još</strong></button>
      </div>
      {blocked.length ? <p className="ks-task-blocked">{blocked[0].error}</p> : null}
      {members.length ? (
        <section aria-labelledby="izbor-podredjeni">
          <h3 id="izbor-podredjeni">{roots.length === 1 ? 'Podređeni' : 'Izabrano'}</h3>
          <ul className="ks-task-members">
            {members.map((member) => (
              <li key={member.id}>
                <button type="button" className="ks-formation-pick" onClick={() => selection.choose(member.id)}>{member.name}</button>
                <span>{member.kind === 'formation' ? 'raspon' : member.place}</span>
                <span className={member.kind !== 'formation' && member.distance >= FAR_FROM_FORMATION_KM ? 'is-far' : undefined}>{member.km === null ? '—' : formatKm(member.km)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <SelectionPosition key={`polozaj-${roots.join(',')}`} formations={formations} simulationId={commandCenter.simulationId} isSaving={isSaving} onCenter={onCenter} onTargetOrder={onTargetOrder} />
      <SelectionSupply formations={formations} isSaving={isSaving || mapUnits.isBusy} isSingle={isSingle} onBatch={onBatch} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
    </TaskPanel>
  );
}

export default SelectionTask;
