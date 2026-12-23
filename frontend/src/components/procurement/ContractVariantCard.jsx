import { useEffect, useState } from 'react';
import { formatInteger, formatMoney, formatPercent, formatSignedPercent, formatTurn } from '../../utils/procurementUi';
import { describePayments } from '../../utils/negotiationDiffUi';
import { DataTable, GameButton } from '../ui';
import ProcurementNotice from './ProcurementNotice';

function describeBatchSource(batch) {
  if (batch.atSigning) return 'Sa stanja, pri potpisu';
  return batch.fromStock ? 'Sa stanja (rezervisano)' : 'Iz proizvodnje';
}

// Roba predata pri potpisu placa se cela; avans se odnosi samo na kasnije serije.
function splitPayNow(variant) {
  const atSigning = variant.batches.filter((batch) => batch.atSigning)
    .reduce((sum, batch) => sum + Number(batch.quantity) * Number(batch.unitPrice), 0);
  const hasLaterBatches = variant.batches.some((batch) => !batch.atSigning);
  return { atSigning, advance: Math.max(0, Number(variant.payNow) - atSigning), hasLaterBatches };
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

// Jedna varijanta ugovora kao kartica kita: cijena, rok i dugme za potpis (REQ-SW-161). Interni EV vidi samo GM.
// Busy stanje nosi samo dugme varijante koja se potpisuje (REQ-SW-1051).
function ContractVariantCard({ variant, timeline, canSign, isBusy, onSign, buyerBudget, isSigned = false, installments = [] }) {
  const [isSigning, setSigning] = useState(false);
  useEffect(() => { if (!isBusy) setSigning(false); }, [isBusy]);
  const payNow = splitPayNow(variant);
  const advanceLabel = payNow.hasLaterBatches
    ? `avans ${formatPercent(variant.advanceShare, 0)} na kasnije serije`
    : 'sve plaćeno pri potpisu';
  const exceedsBudget = buyerBudget != null && Number(variant.payNow) > Number(buyerBudget);
  const isLater = variant.requestedDeliveryTurn != null && variant.lastDeliveryTurn > variant.requestedDeliveryTurn;
  const isDeviation = variant.quantity < variant.requestedQuantity || isLater;
  return (
    <>
      <article className="procurement-variant-card negotiation-side-scroll">
        <header className="procurement-variant-head">
          <div>
            <h4>{variant.label}</h4>
            <p className="ui-muted">{variant.reason}</p>
          </div>
          <div className="procurement-variant-total">
            <strong>{formatMoney(variant.totalValue)}</strong>
            <span className="ui-muted">{formatInteger(variant.quantity)} kom · {advanceLabel}</span>
          </div>
        </header>

        {isDeviation ? (
          <ProcurementNotice tone="gold">
            Odstupanje od zahtjeva: {formatInteger(variant.quantity)} od traženih {formatInteger(variant.requestedQuantity)} kom.
            {isLater ? ` Traženi rok: ${formatTurn(variant.requestedDeliveryTurn, timeline)}; ponuđeni: ${formatTurn(variant.lastDeliveryTurn, timeline)}.` : ''}
          </ProcurementNotice>
        ) : null}

        {variant.quantity < variant.requestedQuantity ? <p className="ui-muted">
          Potpisuješ samo ponuđenu količinu. Ako je zadana ručna raspodjela po jedinicama, smanjuje se proporcionalno.
        </p> : null}

        {exceedsBudget ? <ProcurementNotice tone="red">Za ovu uplatu prikazana kasa kupca ima {formatMoney(buyerBudget)}.</ProcurementNotice> : null}

        <dl className="procurement-variant-facts">
          <div>
            <dt>Plaća se odmah</dt>
            <dd className={exceedsBudget ? 'procurement-negative' : undefined}>{formatMoney(variant.payNow)}</dd>
            {payNow.atSigning > 0 && payNow.advance > 0.5 ? (
              <small className="ui-muted">
                {formatMoney(payNow.atSigning)} roba sa stanja + {formatMoney(payNow.advance)} avans {formatPercent(variant.advanceShare, 0)} na kasnije serije
              </small>
            ) : null}
          </div>
          <div><dt>Prva isporuka</dt><dd>{formatTurn(variant.firstDeliveryTurn, timeline)}</dd></div>
          <div><dt>Posljednja isporuka</dt><dd>{formatTurn(variant.lastDeliveryTurn, timeline)}</dd></div>
        </dl>

        <DataTable label="Serije varijante" columns={batchColumns(timeline)} rows={variant.batches} rowKey="seq" emptyTitle="Nema serija" />

        <p className="ui-muted procurement-payments">
          Plaćanja: {describePayments({ payments: variant.payments, isSigned, installments, timeline }).map((payment) => `${payment.when} ${formatMoney(payment.amount)}`).join(' · ')}
        </p>

        {variant.internal ? (
          <p className="procurement-internal ui-muted">
            GM uvid: očekivana vrijednost {formatMoney(variant.internal.ev)}, marža {formatPercent(variant.internal.marginRate)},
            procjena prihvatanja {formatPercent(variant.internal.acceptance, 0)}
          </p>
        ) : null}
      </article>
      {canSign ? (
        <div className="co-actions">
          <GameButton variant="primary" busy={isBusy && isSigning} busyLabel="Potpisivanje…" disabled={isBusy && !isSigning}
            onClick={() => { setSigning(true); onSign(variant); }}>
            Potpiši ovu varijantu
          </GameButton>
        </div>
      ) : null}
    </>
  );
}

export default ContractVariantCard;
