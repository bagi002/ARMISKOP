import { formatMarketListedDate, formatMarketWithdrawnDate, resolveMarketWithdrawalReasonLabel } from '../utils/simulationMarketHistoryUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { Chip, DataTable } from './ui';

const REASON_TONES = { manual: 'gold', automatic: 'blue' };

const COLUMNS = [
  { key: 'name', label: 'Naziv', sortable: true },
  { key: 'categoryLabel', label: 'Kategorija', sortable: true },
  { key: 'soldCopies', label: 'Prodati primjerci', align: 'right', sortable: true, render: (weapon) => formatRoundedNumber(weapon.soldCopies ?? 0) },
  { key: 'listed', label: 'Datum postavljanja', render: (weapon) => formatMarketListedDate(weapon.listedYear, weapon.listedMonth) },
  { key: 'withdrawn', label: 'Datum povlačenja', render: (weapon) => formatMarketWithdrawnDate(weapon.withdrawnYear, weapon.withdrawnMonth) },
  {
    key: 'withdrawalReason', label: 'Tip povlačenja',
    render: (weapon) => (
      <Chip tone={REASON_TONES[(weapon.withdrawalReason ?? '').toLowerCase()] ?? 'neutral'}>
        {resolveMarketWithdrawalReasonLabel(weapon.withdrawalReason)}
      </Chip>
    )
  }
];

// Stari katalog povucenog oruzja (pre kompanija) kao tabela kita.
function SimulationMarketWithdrawnTable({ weapons }) {
  return <DataTable label="Povučeno naoružanje starog marketa" columns={COLUMNS} rows={weapons} emptyTitle="Nema povučenog naoružanja" emptyMessage="Trenutno nema povučenog naoružanja." />;
}

export default SimulationMarketWithdrawnTable;
