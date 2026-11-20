import { formatEur } from '../../utils/cityEconomyUi';
import { resolveExpenseColor, resolveIncomeColor } from '../../utils/stateFinanceUi';
import { buildYearHistory, formatSignedEur, resolveSignTone } from '../../utils/stateEconomyViewUi';
import DashCard from './DashCard';
import StateFlowList from './StateFlowList';

function Fact({ label, value, tone = '', onClick }) {
  return (
    <button type="button" className={`state-fact ${tone}`} onClick={onClick}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>Detalji</small>
    </button>
  );
}

function formatTotal(value, isEstimate) {
  if (value === null || value === undefined) return '-';
  return `${formatEur(value)}${isEstimate ? ' *' : ''}`;
}

// Pregled ekonomije: sta stize i sta se placa pri obracunu, prihodi i rashodi po godinama i brzi pokazatelji
// (REQ-SW-269, REQ-SW-273).
function StateEconomyOverview({ record, onOpenView }) {
  const { incomeForecast, obligations, debts, armyUpkeep, un } = record;
  const history = buildYearHistory(record);
  const shortage = record.state.budget + incomeForecast.total - obligations.total < 0;
  return (
    <div className="state-economy-view">
      {shortage ? (
        <p className="form-message error state-obligations-warning">
          Budzet ne pokriva obaveze sledeceg obracuna; neke rate ce kasniti ili ce budzet otici u minus.
        </p>
      ) : null}
      <div className="state-economy-columns">
        <DashCard title="Sta stize pri obracunu" meta={formatEur(incomeForecast.total)} className="state-flow-card is-in">
          <StateFlowList items={incomeForecast.items} colorOf={resolveIncomeColor} emptyText="Nema ocekivanih priliva." />
        </DashCard>
        <DashCard title="Sta se placa pri obracunu" meta={formatEur(obligations.total)} className="state-flow-card is-out">
          <StateFlowList items={obligations.items} colorOf={resolveExpenseColor} emptyText="Drzava nema automatskih placanja." />
        </DashCard>
      </div>
      <div className="state-facts">
        {record.state.isConfederation ? (
          <Fact
            label="Doprinosi clanica (procena)"
            value={formatEur(record.confederationContributionsTotal ?? 0)}
            tone="is-in"
            onClick={() => onOpenView('contributions')}
          />
        ) : null}
        <Fact label="Odrzavanje vojske po potezu" value={formatEur(armyUpkeep.summary.perTurn)} tone="is-out" onClick={() => onOpenView('upkeep')} />
        <Fact label="Nas dug" value={formatEur(debts.owedSummary.remainingAmount)} tone={debts.owedSummary.remainingAmount > 0 ? 'is-out' : ''} onClick={() => onOpenView('loans')} />
        <Fact label="Drugi nam duguju" value={formatEur(debts.receivableSummary.remainingAmount)} tone={debts.receivableSummary.remainingAmount > 0 ? 'is-in' : ''} onClick={() => onOpenView('loans')} />
        <Fact label="UN taksa sledeceg obracuna" value={formatEur(un.estimatedTax)} onClick={() => onOpenView('un')} />
      </div>
      <DashCard title="Po godinama" meta="* godina u toku: knjizeno + procena obracuna poteza u toku" className="state-history-card">
        <table className="state-econ-table">
          <thead>
            <tr><th>Godina</th><th>Prihodi</th><th>Rashodi</th><th>Bilans</th></tr>
          </thead>
          <tbody>
            {history.map((row) => (
              <tr key={row.index}>
                <td>{row.label}<small>{row.hint}</small></td>
                <td className="is-in"><button type="button" className="state-link" onClick={() => onOpenView('income')}>{formatTotal(row.incomeTotal, row.isEstimate)}</button></td>
                <td className="is-out"><button type="button" className="state-link" onClick={() => onOpenView('expense')}>{formatTotal(row.expenseTotal, row.isEstimate)}</button></td>
                <td className={resolveSignTone(row.balance)}><strong>{formatSignedEur(formatEur, row.balance)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </DashCard>
    </div>
  );
}

export default StateEconomyOverview;
