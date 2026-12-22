import { ARMY_ROOT_NODE_ID } from '../../../utils/armyCommandCenterUi';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';
import { GameButton } from '../../ui';
import ArmyConsolidateWeaponsButton from '../node/ArmyConsolidateWeaponsButton';
import FormationRegroupPanel from './FormationRegroupPanel';
import SupplyTable from './SupplyTable';

// Ploča bez izbora (REQ-SW-1370): radnje i popuna cijele vojske uz prostornu provjeru formacija (REQ-SW-1362).
function FormationArmyPanel({ formations, commandCenter, nodeActions, incomingByNode, isSaving, onBatch, onOpenWeapons, onOpenProcurement }) {
  const { total } = formations;
  const { rootNode } = commandCenter;
  const incoming = incomingByNode?.get(ARMY_ROOT_NODE_ID);
  const canRefill = total.supply.some((row) => row.missing > 0 && row.reserve > 0);
  const isBlocked = isSaving || total.units.length === 0;
  const facts = [
    ['Jedinica', formatRoundedNumber(total.units.length)],
    ['Ljudi', formatRoundedNumber(total.personnel)],
    ['Popuna', formatFillWithShortage(total.fill, total.missing)],
    ['Poeni jedinica', formatWeaponStat(total.points)]
  ];
  return (
    <section className="ks-panel ks-formation-selection ks-formation-army" aria-label="Cijela vojska">
      <header>
        <h2>Cijela vojska</h2>
        <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <p className="ui-muted">Izaberi jedinicu ili formaciju za radnje nad njom.</p>
      </header>
      <div className="ks-formation-actions">
        <GameButton size="small" variant={canRefill && !formations.proposal.moves.length ? 'primary' : 'secondary'} disabled={isBlocked || !canRefill} title={canRefill ? 'Prebaci najbolje naoružanje iz Rezerve u sve jedinice' : 'Rezerva nema ono što jedinicama fali'}
          onClick={() => nodeActions.onRefillNode(rootNode)}>Popuni iz Rezerve</GameButton>
        <GameButton size="small" disabled={isBlocked} title="Zamijeni slabije naoružanje jačim iz Rezerve" onClick={() => nodeActions.onUpgradeNode(rootNode)}>Modernizuj iz Rezerve</GameButton>
        <GameButton size="small" disabled={isBlocked} title="Najelitnije jedinice dobijaju najjače naoružanje, pa redom" onClick={() => nodeActions.onPullFromLessElite(rootNode)}>Presortiraj po elitnosti</GameButton>
        <ArmyConsolidateWeaponsButton node={rootNode} isSaving={isSaving} onConsolidateWeapons={nodeActions.onConsolidateWeapons} />
        <GameButton size="small" variant="ghost" onClick={onOpenProcurement}>Nabavke ›</GameButton>
      </div>
      <div className="ks-formation-columns">
        <section aria-labelledby="vojska-popuna">
          <h3 id="vojska-popuna">Naoružanje i popuna</h3>
          <SupplyTable rows={total.supply} incoming={incoming} onOpenCategory={(cat) => onOpenWeapons({ cat })} />
        </section>
        <FormationRegroupPanel formations={formations} isSaving={isSaving} onBatch={onBatch} />
      </div>
    </section>
  );
}

export default FormationArmyPanel;
