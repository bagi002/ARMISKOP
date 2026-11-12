import { formatEur } from '../../utils/cityEconomyUi';
import { formatShare } from '../../utils/stateEconomyStatsUi';
import { resolveChangeTone, resolveGroupColor } from '../../utils/stateFinanceUi';
import { isEstimatedItem } from '../../utils/stateEconomyViewUi';

function formatChange(value) {
  if (value === null || value === undefined) return '-';
  if (Math.abs(value) < 0.5) return 'bez promene';
  return `${value > 0 ? '+' : '-'}${formatEur(Math.abs(value))}`;
}

function AmountCells({ entry, kind }) {
  return (
    <>
      <td>{formatEur(entry.amount)}</td>
      <td>{formatShare(entry.percent)}</td>
      <td>{entry.previousAmount === null ? '-' : formatEur(entry.previousAmount)}</td>
      <td className={`is-${resolveChangeTone(entry.change, kind)}`}>{formatChange(entry.change)}</td>
    </>
  );
}

// Prihodi ili rashodi godine kao tabela: red grupe sa zbirom, ispod njega stavke grupe (REQ-SW-263, REQ-SW-265, REQ-SW-273).
function StateLedgerTable({ ledger, kind, comparisonLabel }) {
  return (
    <table className="state-econ-table state-ledger-table">
      <thead>
        <tr><th>Stavka</th><th>Iznos</th><th>Udeo</th><th>{comparisonLabel}</th><th>Promena</th></tr>
      </thead>
      {ledger.groups.map((group) => (
        <tbody key={group.key}>
          <tr className={`is-group ${group.amount > 0 ? '' : 'is-zero'}`}>
            <th scope="rowgroup">
              <i className="state-stats-dot" style={{ background: resolveGroupColor(kind, group.key) }} aria-hidden="true" />
              {group.label}
            </th>
            <AmountCells entry={group} kind={kind} />
          </tr>
          {group.items.map((item) => (
            <tr key={item.key} className={item.amount > 0 ? '' : 'is-zero'}>
              <td className="state-ledger-item">
                {item.label}
                {isEstimatedItem(ledger, item.key) ? <em className="state-estimate-tag">procena</em> : null}
              </td>
              <AmountCells entry={item} kind={kind} />
            </tr>
          ))}
        </tbody>
      ))}
      <tfoot>
        <tr>
          <th>Ukupno</th>
          <td><strong>{formatEur(ledger.total)}</strong></td>
          <td>100%</td>
          <td>{ledger.previousTotal === null ? '-' : formatEur(ledger.previousTotal)}</td>
          <td className={`is-${resolveChangeTone(ledger.previousTotal === null ? null : ledger.total - ledger.previousTotal, kind)}`}>
            {formatChange(ledger.previousTotal === null ? null : ledger.total - ledger.previousTotal)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

export default StateLedgerTable;
