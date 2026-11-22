import { useMemo } from 'react';
import { EXPENSE_GROUP_LABELS } from '../../utils/companyBusinessUi';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { formatTurnLabel } from '../../utils/statisticsUi';
import { DataTable } from '../ui';

const GROUPS = Object.keys(EXPENSE_GROUP_LABELS);
const moneyCell = (value, negative = false) => (value ? <span className={negative ? 'procurement-negative' : ''}>{formatRoundedCurrency(value)}</span> : '-');

// Poslovanje po potezima (najnoviji prvi): prihod, rashodi po grupama, neto tok, novac i kredit na kraju poteza (DataTable).
function CompanyBusinessTable({ series, turns }) {
  const columns = useMemo(() => {
    const turnByNumber = new Map(turns.map((turn) => [turn.turnNumber, turn]));
    const groups = GROUPS.filter((group) => series.some((point) => Number(point.expensesByGroup?.[group] ?? 0) > 0));
    return [
      { key: 'turn', label: 'Potez', render: (point) => (turnByNumber.has(point.turnNumber) ? formatTurnLabel(turnByNumber.get(point.turnNumber)) : point.turnNumber) },
      { key: 'revenue', label: 'Prihod', align: 'right', render: (point) => moneyCell(point.revenue) },
      ...groups.map((group) => ({
        key: `group-${group}`, label: EXPENSE_GROUP_LABELS[group], align: 'right', render: (point) => moneyCell(point.expensesByGroup?.[group], true)
      })),
      {
        key: 'netFlow', label: 'Neto tok', align: 'right',
        cellClassName: (point) => (point.netFlow > 0 ? 'positive' : point.netFlow < 0 ? 'negative' : ''),
        render: (point) => formatRoundedCurrency(point.netFlow)
      },
      { key: 'cash', label: 'Novac', align: 'right', render: (point) => formatRoundedCurrency(point.cash) },
      { key: 'creditDrawn', label: 'Kredit', align: 'right', render: (point) => moneyCell(point.creditDrawn, true) }
    ];
  }, [series, turns]);
  const rows = useMemo(() => [...series].reverse(), [series]);

  return (
    <div className="companies-scroll-box">
      <DataTable columns={columns} rows={rows} rowKey="turnNumber" label="Poslovanje po potezima" emptyTitle="Nema poteza" />
    </div>
  );
}

export default CompanyBusinessTable;
