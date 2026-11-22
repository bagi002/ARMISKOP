import { formatMarketListedDate, formatMarketWithdrawnDate, resolveMarketWithdrawalReasonLabel } from '../utils/simulationMarketHistoryUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { Chip, DataTable } from './ui';

const REASON_TONES = { manual: 'gold', automatic: 'blue' };

const COLUMNS = [
  { key: 'name', label: 'Naziv', sortable: true },
  { key: 'categoryLabel', label: 'Kategorija', sortable: true },
  { key: 'soldCopies', label: 'Prodati primerci', align: 'right', sortable: true, render: (weapon) => formatRoundedNumber(weapon.soldCopies ?? 0) },
  { key: 'listed', label: 'Datum postavljanja', render: (weapon) => formatMarketListedDate(weapon.listedYear, weapon.listedMonth) },
  { key: 'withdrawn', label: 'Datum povlacenja', render: (weapon) => formatMarketWithdrawnDate(weapon.withdrawnYear, weapon.withdrawnMonth) },
  {
    key: 'withdrawalReason', label: 'Tip povlacenja',
    render: (weapon) => (
      <Chip tone={REASON_TONES[(weapon.withdrawalReason ?? '').toLowerCase()] ?? 'neutral'}>
        {resolveMarketWithdrawalReasonLabel(weapon.withdrawalReason)}
      </Chip>
    )
  }
];

// Stari katalog povucenog oruzja (pre kompanija) kao tabela kita.
function SimulationMarketWithdrawnTable({ weapons }) {
  return <DataTable label="Povuceno naoruzanje starog marketa" columns={COLUMNS} rows={weapons} emptyTitle="Nema povucenog naoruzanja" emptyMessage="Trenutno nema povucenog naoruzanja." />;
}

export default SimulationMarketWithdrawnTable;
