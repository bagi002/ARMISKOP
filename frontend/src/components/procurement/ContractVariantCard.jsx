import { formatInteger, formatMoney, formatPercent, formatSignedPercent, formatTurn } from '../../utils/procurementUi';
import { DataTable, GameButton, GamePanel } from '../ui';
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
    { key: 'unitPrice', label: 'Cena/kom', align: 'right', render: (batch) => formatMoney(batch.unitPrice) },
    { key: 'marketAdjustment', label: 'Trziste', align: 'right', render: (batch) => formatSignedPercent(batch.marketAdjustment) },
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
function ContractVariantCard({ variant, timeline, canSign, isBusy, onSign }) {
  const payNow = splitPayNow(variant);
  const advanceLabel = payNow.hasLaterBatches
    ? `avans ${formatPercent(variant.advanceShare, 0)} na kasnije serije`
    : 'sve placeno pri potpisu';
  const isDeviation = variant.quantity < variant.requestedQuantity
    || (variant.requestedDeliveryTurn != null && variant.lastDeliveryTurn > variant.requestedDeliveryTurn);
  return (
    <GamePanel as="article" chamfered={false} className="procurement-variant-card">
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
          Odstupanje od zahtjeva: {formatInteger(variant.quantity)} od trazenih {formatInteger(variant.requestedQuantity)} kom.
          {variant.requestedDeliveryTurn != null ? ` Trazeni rok: ${formatTurn(variant.requestedDeliveryTurn, timeline)}; ponudjeni: ${formatTurn(variant.lastDeliveryTurn, timeline)}.` : ''}
        </ProcurementNotice>
      ) : null}

      {variant.quantity < variant.requestedQuantity ? <p className="ui-muted">
        Potpisujete samo ponudjenu kolicinu. Ako je zadana rucna raspodela po jedinicama, smanjuje se proporcionalno.
      </p> : null}

      <dl className="procurement-variant-facts">
        <div>
          <dt>Placa se odmah</dt>
          <dd>{formatMoney(variant.payNow)}</dd>
          {payNow.atSigning > 0 && payNow.advance > 0.5 ? (
            <small className="ui-muted">
              {formatMoney(payNow.atSigning)} roba sa stanja + {formatMoney(payNow.advance)} avans {formatPercent(variant.advanceShare, 0)} na kasnije serije
            </small>
          ) : null}
        </div>
        <div><dt>Prva isporuka</dt><dd>{formatTurn(variant.firstDeliveryTurn, timeline)}</dd></div>
        <div><dt>Poslednja isporuka</dt><dd>{formatTurn(variant.lastDeliveryTurn, timeline)}</dd></div>
      </dl>

      <DataTable label="Serije varijante" columns={batchColumns(timeline)} rows={variant.batches} rowKey="seq" emptyTitle="Nema serija" />

      <p className="ui-muted procurement-payments">
        Placanja: {variant.payments.map((payment) => `${formatTurn(payment.dueTurn, timeline)} ${formatMoney(payment.amount)}`).join(' · ')}
      </p>

      {variant.internal ? (
        <p className="procurement-internal ui-muted">
          GM uvid: ocekivana vrednost {formatMoney(variant.internal.ev)}, marza {formatPercent(variant.internal.marginRate)},
          procena prihvatanja {formatPercent(variant.internal.acceptance, 0)}
        </p>
      ) : null}

      {canSign ? (
        <div className="co-actions">
          <GameButton variant="primary" disabled={isBusy} onClick={() => onSign(variant)}>
            {isBusy ? 'Potpisivanje...' : 'Potpisi ovu varijantu'}
          </GameButton>
        </div>
      ) : null}
    </GamePanel>
  );
}

export default ContractVariantCard;
