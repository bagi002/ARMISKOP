import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { ShareSlider } from '../../komanda';
import { DataTable } from '../../ui';

const percent = (value, signed = false) => value == null ? '—' : `${signed && value > 0 ? '+' : ''}${value}%`;

// Iznos po važećoj raspodjeli; nacrt u istoj ćeliji pokazuje novi iznos i razliku.
function DraftAmount({ current, preview }) {
  const delta = current === null || preview === null ? 0 : preview - current;
  if (Math.abs(delta) < 0.5) return <span className={current < 0 ? 'ks-tone-bad' : undefined}>{formatSettlementAmount(current)}</span>;
  return (
    <>
      <span className={preview < 0 ? 'ks-tone-bad' : undefined}>{formatSettlementAmount(preview)}</span>
      <small className={delta < 0 ? 'ks-tone-bad' : 'ks-tone-good'}>{formatSettlementAmount(delta, true)}</small>
    </>
  );
}

// Kase kroz obračun i raspodjelu u istom redu (REQ-SW-1387): lijevo novac, desno procenti.
function StateMoneyTable({ draft, canEdit, selected, onSelect }) {
  const columns = [
    { key: 'label', label: 'Kasa', render: (row) => (
      <button type="button" className="ks-finance-row-button" data-pot={row.key} aria-pressed={row.key === selected} onClick={() => onSelect(row.key)}>
        {row.label}
      </button>
    ) },
    { key: 'balance', label: 'U kasi', render: ({ balance }) => formatSettlementAmount(balance), numeric: true },
    { key: 'income', label: 'Priliv', render: (row) => <DraftAmount current={row.currentIncome} preview={canEdit ? row.previewIncome : row.currentIncome} />, numeric: true },
    { key: 'mandatory', label: 'Plaća', render: ({ mandatory }) => formatSettlementAmount(mandatory), numeric: true },
    { key: 'after', label: 'Poslije obračuna', render: (row) => <DraftAmount current={row.currentAfter} preview={canEdit ? row.previewAfter : row.currentAfter} />, numeric: true },
    { key: 'share', label: 'Važi sada', className: 'is-allocation', render: ({ share }) => percent(share), numeric: true },
    { key: 'value', label: 'Nacrt', render: (row) => (
      <ShareSlider label={row.label} pot={row.key} value={draft.values[row.key]} limits={draft.balance.limitsOf(row.key)} isLocked={draft.balance.isLocked(row.key)}
        isDisabled={draft.saving} onMove={(value) => draft.balance.move(row.key, value)} onToggleLock={() => draft.balance.toggleLock(row.key)}
        onFocus={() => onSelect(row.key)} />
    ), numeric: true },
    { key: 'delta', label: 'Razlika', render: ({ value, share }) => percent(value === null ? null : value - share, true), numeric: true },
    { key: 'minimum', label: 'Minimum', render: ({ minimumShare }) => percent(minimumShare), numeric: true }
  ];
  return (
    <DataTable className="ks-budget-draft-table ks-money-table" columns={canEdit ? columns : columns.filter(({ key }) => key !== 'value' && key !== 'delta')}
      rows={draft.preview.rows} rowKey="key" label="Obračun i raspodjela po kasama" selectedKey={selected} />
  );
}

export { percent };
export default StateMoneyTable;
