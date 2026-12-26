import { ARMY_ROOT_NODE_ID } from '../../../utils/armyCommandCenterUi';
import { FAR_FROM_FORMATION_KM } from '../../../utils/armyFormationBoardUi';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';
import { GameButton } from '../../ui';
import SupplyTable from '../formations/SupplyTable';
import ArmyConsolidateWeaponsButton from '../node/ArmyConsolidateWeaponsButton';
import FieldUnitsNotice from './FieldUnitsNotice';
import TaskFacts from './TaskFacts';
import TaskPanel from './TaskPanel';

const GUIDE = Object.freeze({
  tree: 'Klikni karticu pa je premjesti, popuni, prebaci u rezervni sastav ili od nje napravi novu formaciju. Ctrl dodaje u izbor, a dvoklik otvara naoružanje. Karticu možeš i prevući na drugu formaciju. Kretanje i prostor formacije zadaješ na Karti.',
  list: 'Klikni red pa ga premjesti, popuni, prebaci u rezervni sastav ili od njega napravi novu formaciju. Ctrl dodaje u izbor, Shift bira niz, a dvoklik otvara naoružanje. Red možeš i prevući na drugu formaciju. Kretanje i prostor formacije zadaješ na Karti.'
});

// Cijela vojska (REQ-SW-1370, REQ-SW-1417): šta se ovdje može uraditi, popuna iz Rezerve i prostorna provjera koja vodi na Kartu.
function ArmyOverviewTask({ formations, commandCenter, simulationId, nodeActions, incomingByNode, isSaving, isTree, panelRef, onOpenMap, onOpenWeapons, onOpenProcurement }) {
  const { farCount, mapState, total } = formations;
  const { rootNode } = commandCenter;
  const canRefill = total.supply.some((row) => row.missing > 0 && row.reserve > 0);
  const isBlocked = isSaving || total.units.length === 0;
  return (
    <TaskPanel ref={panelRef} task="army" className="ks-formation-army" title="Cijela vojska">
      <TaskFacts facts={[
        ['Jedinica', formatRoundedNumber(total.units.length)], ['Ljudi', formatRoundedNumber(total.personnel)],
        ['Popuna', formatFillWithShortage(total.fill, total.missing)], ['Poeni', formatWeaponStat(total.points)]
      ]} />
      <p className="ks-task-guide">{isTree ? GUIDE.tree : GUIDE.list}</p>
      <section aria-labelledby="vojska-popuna">
        <h3 id="vojska-popuna">Naoružanje i popuna</h3>
        <SupplyTable rows={total.supply} incoming={incomingByNode?.get(ARMY_ROOT_NODE_ID)} onOpenCategory={(cat) => onOpenWeapons({ cat })} />
        <div className="ks-task-buttons">
          <GameButton size="small" variant={canRefill ? 'primary' : 'secondary'} disabled={isBlocked || !canRefill} title={canRefill ? 'Prebaci najbolje naoružanje iz Rezerve u sve jedinice' : 'Rezerva nema ono što jedinicama fali'}
            onClick={() => nodeActions.onRefillNode(rootNode)}>Popuni iz Rezerve</GameButton>
          <GameButton size="small" disabled={isBlocked} title="Zamijeni slabije naoružanje jačim iz Rezerve" onClick={() => nodeActions.onUpgradeNode(rootNode)}>Modernizuj iz Rezerve</GameButton>
          <GameButton size="small" disabled={isBlocked} title="Najelitnije jedinice dobijaju najjače naoružanje, pa redom" onClick={() => nodeActions.onPullFromLessElite(rootNode)}>Presortiraj po elitnosti</GameButton>
          <GameButton size="small" onClick={onOpenProcurement}>Nabavke ›</GameButton>
          <ArmyConsolidateWeaponsButton node={rootNode} isSaving={isSaving} onConsolidateWeapons={nodeActions.onConsolidateWeapons} />
        </div>
      </section>
      {mapState.status === 'loading' ? null : (
        <section className="ks-formation-spatial" aria-labelledby="vojska-prostorno">
          <h3 id="vojska-prostorno">Prostorna provjera</h3>
          <p>{!mapState.record.map ? 'Položaj jedinica traži kartu partije.'
            : farCount ? <><strong className="is-warn">{formatRoundedNumber(farCount)}</strong> od {formatRoundedNumber(total.units.length)} jedinica je {FAR_FROM_FORMATION_KM} km ili više od svoje formacije.</>
              : 'Sve jedinice su blizu svoje formacije.'}</p>
          <GameButton size="small" disabled={!mapState.record.map} onClick={onOpenMap}>Karta i reorganizacija ›</GameButton>
          <FieldUnitsNotice formations={formations} simulationId={simulationId} isSaving={isSaving} />
        </section>
      )}
    </TaskPanel>
  );
}

export default ArmyOverviewTask;
