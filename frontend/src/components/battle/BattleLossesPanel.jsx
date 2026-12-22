import { buildBattleCategoryLossRows, countGroundFireHelicopterLosses } from '../../utils/simulationBattleUi';
import { DataTable, GamePanel } from '../ui';

// Gubici po kategoriji u jednoj DataTable (REQ-SW-627; ranije REQ-SW-088 napomena o helikopterima).
function BattleLossesPanel({ attacker, defender, battle, casualties }) {
  const rows = buildBattleCategoryLossRows(attacker, defender).filter((row) => row.attackerLostQuantity || row.defenderLostQuantity);
  const helicopters = countGroundFireHelicopterLosses(casualties);
  const columns = [
    { key: 'label', label: 'Kategorija', rowHeader: true },
    { key: 'attackerLostQuantity', label: `Napad · ${battle.attackerStateName}` },
    { key: 'defenderLostQuantity', label: `Odbrana · ${battle.defenderStateName}` }
  ];
  return (
    <GamePanel className="br-losses" eyebrow="Gubici" title={`Gubici: ${attacker.losses.quantity + defender.losses.quantity} kom. ukupno`}>
      <DataTable label="Izgubljeno naoružanje po kategoriji i strani" columns={columns} rows={rows} rowKey="category"
        footer={<tr><th scope="row">Ukupno</th><td>{attacker.losses.quantity}</td><td>{defender.losses.quantity}</td></tr>}
        emptyTitle="Nema gubitaka" emptyMessage="Nijedna strana još nije izgubila naoružanje." />
      {helicopters.attacker + helicopters.defender > 0 ? (
        <p className="so-note">Helikoptere oborene kopnenom vatrom (napad {helicopters.attacker}, odbrana {helicopters.defender} kom.) kopnene snage plaćaju dvostrukim HELTH-om.</p>
      ) : null}
    </GamePanel>
  );
}

export default BattleLossesPanel;
