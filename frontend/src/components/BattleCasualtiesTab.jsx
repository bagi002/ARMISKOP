import { buildBattleCategoryLossRows, countGroundFireHelicopterLosses } from '../utils/simulationBattleUi';

function BattleCasualtiesTab({ attacker, defender, attackerStateName, defenderStateName, casualties }) {
  const rows = buildBattleCategoryLossRows(attacker, defender);
  const groundFireHelicopters = countGroundFireHelicopterLosses(casualties);
  const totals = rows.reduce(
    (result, row) => ({
      attacker: result.attacker + row.attackerLostQuantity,
      defender: result.defender + row.defenderLostQuantity
    }),
    { attacker: 0, defender: 0 }
  );

  return (
    <div className="battle-casualties-wrapper">
      <table className="battle-casualties-table">
        <caption>Izgubljena kolicina naoruzanja po kategoriji i strani</caption>
        <thead>
          <tr>
            <th scope="col">Kategorija</th>
            <th scope="col">Napad - {attackerStateName}</th>
            <th scope="col">Odbrana - {defenderStateName}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.category}>
              <th scope="row">{row.label}</th>
              <td>{row.attackerLostQuantity}</td>
              <td>{row.defenderLostQuantity}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Ukupno</th>
            <td>{totals.attacker}</td>
            <td>{totals.defender}</td>
          </tr>
        </tfoot>
      </table>
      {groundFireHelicopters.attacker + groundFireHelicopters.defender > 0 ? (
        <p className="battle-casualties-note">
          Helikoptere oborene kopnenom vatrom (napad {groundFireHelicopters.attacker}, odbrana{' '}
          {groundFireHelicopters.defender} kom.) kopnene snage placaju dvostrukim HELTH-om; vazdusni fond i PVO ih
          obaraju punom efikasnoscu.
        </p>
      ) : null}
    </div>
  );
}

export default BattleCasualtiesTab;
