import useSelectionActions from '../../../hooks/useSelectionActions';
import { describeSelection } from '../../../utils/armyFormationBoardUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { resolveArmyGroupDisplayName } from '../../../utils/armyGroupNameUi';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { sizeOfArea } from '../../../utils/armyMapAreasUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';
import { GameButton } from '../../ui';
import SelectionOrders from '../formations/SelectionOrders';
import SelectionPosition from '../formations/SelectionPosition';
import SelectionSupply from '../formations/SelectionSupply';
import SelectionActions from './SelectionActions';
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

// Izbor (REQ-SW-1361, REQ-SW-1417, REQ-SW-1469): zbir i brze radnje, pa posao prikaza. Na Karti su to naređenja, a uz Stablo i
// Spisak popuna i položaj. Podređeni se vide u samom prikazu, pa ih ploča ne ponavlja.
function SelectionTask({ work, area, commandCenter, nodeActions, isMap, isSaving, onArea, onBatch, onCenter, onShow, onOpenWeapons, onOpenProcurement }) {
  const { formations } = work;
  const { index, mapState, mapUnits, selection, summary } = formations;
  const { roots } = summary;
  const { actions, node, run } = useSelectionActions({ formations, commandCenter, nodeActions, area, isMap, onBatch, open: work.open, onArea });
  const quick = <SelectionActions actions={actions} isSaving={isSaving || mapUnits.isBusy} onRun={run} onMore={() => work.open('more')} />;
  const place = { formations, simulationId: commandCenter.simulationId, isSaving, onCenter };
  return (
    <TaskPanel ref={work.panelRef} task="selection" className="ks-formation-selection" label="Izabrane jedinice" title={describeSelection(index, roots)} note={<SelectionNote index={index} roots={roots} territory={isMap ? formations.territory : null} cellKm2={mapState.record.map?.cellKm2} onChoose={selection.choose} />}
      backLabel={work.backLabel} onBack={work.back} aside={isMap ? <GameButton size="small" variant="ghost" onClick={selection.clear}>Poništi izbor</GameButton> : null}>
      <TaskFacts facts={[
        node?.type === 'unit' ? null : ['Jedinica', formatRoundedNumber(summary.units.length)],
        ['Ljudi', formatRoundedNumber(summary.personnel)], ['Popuna', formatFillWithShortage(summary.fill, summary.missing)], ['Poeni', formatWeaponStat(summary.points)],
        summary.units.length > 1 ? ['Raspon', formatKm(summary.range)] : null
      ]} />
      {isMap ? <SelectionOrders key={`naredjenja-${roots.join(',')}`} {...place} /> : null}
      {quick}
      {isMap ? null : (
        <>
          <SelectionSupply formations={formations} isSaving={isSaving || mapUnits.isBusy} isSingle={Boolean(node)} unit={node?.type === 'unit' ? node : null} onSetPersonnel={nodeActions.onSetGroupPersonnel} onBatch={onBatch} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
          <SelectionPosition {...place} onShow={onShow} />
        </>
      )}
    </TaskPanel>
  );
}

export default SelectionTask;
