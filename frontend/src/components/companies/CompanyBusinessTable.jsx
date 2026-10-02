import { EXPENSE_GROUP_LABELS } from '../../utils/companyBusinessUi';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { formatTurnLabel } from '../../utils/statisticsUi';

const GROUPS = Object.keys(EXPENSE_GROUP_LABELS);
const moneyCell = (value, negative = false) => (value ? <span className={negative ? 'procurement-negative' : ''}>{formatRoundedCurrency(value)}</span> : '-');

// Poslovanje po potezima (najnoviji prvi): prihod, rashodi po grupama, neto tok, novac i kredit na kraju poteza.
function CompanyBusinessTable({ series, turns }) {
  const turnByNumber = new Map(turns.map((turn) => [turn.turnNumber, turn]));
  const groups = GROUPS.filter((group) => series.some((point) => Number(point.expensesByGroup?.[group] ?? 0) > 0));

  return (
    <div className="states-table-wrap companies-business-table">
      <table className="states-table economy-table">
        <thead>
          <tr>
            <th>Potez</th>
            <th className="numeric">Prihod</th>
            {groups.map((group) => <th key={group} className="numeric">{EXPENSE_GROUP_LABELS[group]}</th>)}
            <th className="numeric">Neto tok</th>
            <th className="numeric">Novac</th>
            <th className="numeric">Kredit</th>
          </tr>
        </thead>
        <tbody>
          {[...series].reverse().map((point) => (
            <tr key={point.turnNumber}>
              <td>{turnByNumber.has(point.turnNumber) ? formatTurnLabel(turnByNumber.get(point.turnNumber)) : point.turnNumber}</td>
              <td className="numeric">{moneyCell(point.revenue)}</td>
              {groups.map((group) => <td key={group} className="numeric">{moneyCell(point.expensesByGroup?.[group], true)}</td>)}
              <td className={`numeric ${point.netFlow > 0 ? 'positive' : ''} ${point.netFlow < 0 ? 'negative' : ''}`}>{formatRoundedCurrency(point.netFlow)}</td>
              <td className="numeric">{formatRoundedCurrency(point.cash)}</td>
              <td className="numeric">{moneyCell(point.creditDrawn, true)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default CompanyBusinessTable;
