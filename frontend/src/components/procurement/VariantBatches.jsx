import { describePayments } from '../../utils/negotiationDiffUi';
import { pickPlural } from '../../utils/pluralUi';
import { formatInteger, formatMoney, formatPercent, formatSignedPercent, formatTurn } from '../../utils/procurementUi';
import { DataTable } from '../ui';

function describeBatchSource(batch) {
  if (batch.atSigning) return 'Sa stanja, pri potpisu';
  return batch.fromStock ? 'Sa stanja (rezervisano)' : 'Iz proizvodnje';
}

function batchColumns(timeline) {
  return [
    { key: 'seq', label: 'Serija' },
    { key: 'dueTurn', label: 'Rok', render: (batch) => formatTurn(batch.dueTurn, timeline) },
    { key: 'quantity', label: 'Kom', align: 'right', render: (batch) => formatInteger(batch.quantity) },
    { key: 'source', label: 'Izvor', render: describeBatchSource },
    { key: 'unitPrice', label: 'Cijena/kom', align: 'right', render: (batch) => formatMoney(batch.unitPrice) },
    { key: 'marketAdjustment', label: 'Tržište', align: 'right', render: (batch) => formatSignedPercent(batch.marketAdjustment) },
    {
      key: 'termsAdjustment', label: 'Uslovi', align: 'right',
      render: (batch) => (
        <span title={(batch.termParts ?? []).map((part) => `${part.label ?? part.key}: ${formatSignedPercent(part.value)}`).join('\n')}>
          {formatSignedPercent(batch.termsAdjustment)}
        </span>
      )
    }
  ];
}

// Serije, plaćanja i GM uvid izabrane varijante; sklopljeno dok igrač ne traži (REQ-SW-1463).
function VariantBatches({ variant, timeline, isSigned, installments, isOpen, onToggle }) {
  const payments = describePayments({ payments: variant.payments, isSigned, installments, timeline });
  const count = variant.batches.length;
  return (
    <details className="negotiation-batches" open={isOpen} onToggle={(event) => onToggle(event.currentTarget.open)}>
      <summary>Serije i plaćanja <span>{count} {pickPlural(count, ['serija', 'serije', 'serija'])} · {payments.length} {pickPlural(payments.length, ['uplata', 'uplate', 'uplata'])}</span></summary>
      <DataTable label="Serije varijante" columns={batchColumns(timeline)} rows={variant.batches} rowKey="seq" emptyTitle="Nema serija" />
      <ul className="negotiation-payments" aria-label="Plaćanja">
        {payments.map((payment) => <li key={payment.key}><span>{payment.when}</span><strong>{formatMoney(payment.amount)}</strong></li>)}
      </ul>
      {variant.internal ? (
        <p className="procurement-internal ui-muted">
          GM uvid: očekivana vrijednost {formatMoney(variant.internal.ev)}, marža {formatPercent(variant.internal.marginRate)},
          procjena prihvatanja {formatPercent(variant.internal.acceptance, 0)}
        </p>
      ) : null}
    </details>
  );
}

export default VariantBatches;
