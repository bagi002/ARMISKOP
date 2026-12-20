import { OBLIGATION_LABELS } from '../../../utils/armyBudgetUi';
import { formatShareDelta } from '../../../utils/defenseArmyBudgetsUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { GameButton } from '../../ui';

const RULES = [
  'Priliv kase Vojska dijeli se vojskama po procentima; ostatak ostaje ministarstvu odbrane (neraspoređeno).',
  'Plate i održavanje vojske plaćaju se iz njenog budžeta i kada ode u minus; rata ugovora čeka ako budžet ne pokriva ratu.',
  'Kupovina, modernizacija, potpis ugovora i ranija uplata smiju potrošiti samo ono što ostane poslije obaveza sljedećeg obračuna.',
  'Vazduhoplovne baze i ugovori bez vojske plaćaju se iz neraspoređenog dijela.'
];

function ArmyFacts({ army, coverage }) {
  const lastTurn = army.lastTurnExpenses?.total ?? 0;
  const obligations = OBLIGATION_LABELS.filter(([key]) => (army.obligations?.[key] ?? 0) > 0);
  return (
    <dl>
      <div><dt>Pokrivenost obaveza</dt><dd className={`ks-tone-${coverage.tone}`}>{coverage.text}</dd></div>
      {obligations.map(([key, label]) => (
        <div key={key}><dt>{label} / potez</dt><dd>{formatSettlementAmount(-army.obligations[key])}</dd></div>
      ))}
      {obligations.length === 0 ? <div><dt>Obaveze / potez</dt><dd>nema</dd></div> : null}
      <div><dt>Raspoloživo za kupovinu</dt><dd>{formatSettlementAmount(army.spendable)}</dd></div>
      <div><dt>Potrošeno prošli potez</dt><dd>{lastTurn > 0 ? formatSettlementAmount(-lastTurn) : '—'}</dd></div>
    </dl>
  );
}

// Dosije izabranog reda u Budžetima vojski (REQ-SW-1325): stanje, obaveze, udio u prilivu i prenos novca.
function DefenseArmyBudgetDetail({ row, simulationId, canEdit, onTransfer }) {
  if (!row) return null;
  const { army } = row;
  return (
    <section className="ks-budget-pot-detail ks-defense-budget-detail" aria-label={`Budžet: ${row.label}`}>
      <h4>{row.label}</h4>
      <p className="ks-tone-quiet">{army ? 'Budžet vojske: plate, održavanje, rate i kupovina.' : 'Dio kase Vojska kojim upravlja ministarstvo odbrane.'}</p>
      <strong className={`ks-defense-budget-balance${row.balance < 0 ? ' ks-tone-bad' : ''}`}>{formatSettlementAmount(row.balance)}</strong>
      {army ? <ArmyFacts army={army} coverage={row.coverage} /> : (
        <dl><div><dt>Plaća</dt><dd>vazduhoplovne baze i ugovore bez vojske</dd></div></dl>
      )}
      <table className="ui-table ks-budget-pot-preview">
        <thead><tr><th scope="col">Udio u prilivu</th><th scope="col">Važi sada</th>{canEdit ? <th scope="col">Nacrt</th> : null}</tr></thead>
        <tbody>
          <tr>
            <th scope="row">Kasa Vojska</th>
            <td>{row.share}%</td>
            {canEdit ? <td>{Math.round(Number(row.value) || 0)}% ({formatShareDelta(row.delta)})</td> : null}
          </tr>
        </tbody>
      </table>
      <div className="ks-finance-actions">
        {army ? <GameButton size="small" to={`/simulations/${simulationId}/armies/${army.armyId}`}>Otvori vojsku</GameButton> : null}
        {canEdit ? <GameButton size="small" onClick={onTransfer}>Prenesi novac</GameButton> : null}
      </div>
      <details className="ks-defense-budget-rules">
        <summary>Kako rade budžeti vojski</summary>
        <ul>{RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul>
      </details>
    </section>
  );
}

export default DefenseArmyBudgetDetail;
