import { formatInteger, formatMoney, formatPercent, formatSignedPercent, formatTurn } from '../../utils/procurementUi';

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

// Jedna varijanta ugovora: serije, rate i obrazlozenje kompanije (REQ-SW-161). Interni EV vidi samo GM.
function ContractVariantCard({ variant, timeline, canSign, isBusy, onSign }) {
  const payNow = splitPayNow(variant);
  const advanceLabel = payNow.hasLaterBatches
    ? `avans ${formatPercent(variant.advanceShare, 0)} na kasnije serije`
    : 'sve placeno pri potpisu';
  return (
    <article className="procurement-variant-card">
      <header className="procurement-variant-head">
        <div>
          <h4>{variant.label}</h4>
          <p className="muted-text">{variant.reason}</p>
        </div>
        <div className="procurement-variant-total">
          <strong>{formatMoney(variant.totalValue)}</strong>
          <span className="muted-text">{formatInteger(variant.quantity)} kom · {advanceLabel}</span>
        </div>
      </header>

      {variant.quantity < variant.requestedQuantity || (variant.requestedDeliveryTurn != null && variant.lastDeliveryTurn > variant.requestedDeliveryTurn) ? (
        <p className="procurement-badge warning">
          Odstupanje od zahtjeva: {formatInteger(variant.quantity)} od trazenih {formatInteger(variant.requestedQuantity)} kom.
          {variant.requestedDeliveryTurn != null ? ` Trazeni rok: ${formatTurn(variant.requestedDeliveryTurn, timeline)}; ponudjeni: ${formatTurn(variant.lastDeliveryTurn, timeline)}.` : ''}
        </p>
      ) : null}

      {variant.quantity < variant.requestedQuantity ? <p className="muted-text">
        Potpisujete samo ponudjenu kolicinu. Ako je zadana rucna raspodela po jedinicama, smanjuje se proporcionalno.
      </p> : null}

      <dl className="procurement-variant-facts">
        <div>
          <dt>Placa se odmah</dt>
          <dd>{formatMoney(variant.payNow)}</dd>
          {payNow.atSigning > 0 && payNow.advance > 0.5 ? (
            <small className="muted-text">
              {formatMoney(payNow.atSigning)} roba sa stanja + {formatMoney(payNow.advance)} avans {formatPercent(variant.advanceShare, 0)} na kasnije serije
            </small>
          ) : null}
        </div>
        <div><dt>Prva isporuka</dt><dd>{formatTurn(variant.firstDeliveryTurn, timeline)}</dd></div>
        <div><dt>Poslednja isporuka</dt><dd>{formatTurn(variant.lastDeliveryTurn, timeline)}</dd></div>
      </dl>

      <div className="market-table-wrap"><table className="procurement-mini-table">
        <thead>
          <tr><th>Serija</th><th>Rok</th><th>Kom</th><th>Izvor</th><th>Cena/kom</th><th>Trziste</th><th>Uslovi</th></tr>
        </thead>
        <tbody>
          {variant.batches.map((batch) => (
            <tr key={batch.seq}>
              <td>{batch.seq}</td>
              <td>{formatTurn(batch.dueTurn, timeline)}</td>
              <td>{formatInteger(batch.quantity)}</td>
              <td>{describeBatchSource(batch)}</td>
              <td>{formatMoney(batch.unitPrice)}</td>
              <td>{formatSignedPercent(batch.marketAdjustment)}</td>
              <td title={(batch.termParts ?? []).map((part) => `${part.label ?? part.key}: ${formatSignedPercent(part.value)}`).join('\n')}>
                {formatSignedPercent(batch.termsAdjustment)}
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>

      <p className="muted-text procurement-payments">
        Placanja: {variant.payments.map((payment) => `${formatTurn(payment.dueTurn, timeline)} ${formatMoney(payment.amount)}`).join(' · ')}
      </p>

      {variant.internal ? (
        <p className="procurement-internal muted-text">
          GM uvid: ocekivana vrednost {formatMoney(variant.internal.ev)}, marza {formatPercent(variant.internal.marginRate)},
          procena prihvatanja {formatPercent(variant.internal.acceptance, 0)}
        </p>
      ) : null}

      {canSign ? (
        <div className="form-actions">
          <button type="button" className="button primary" disabled={isBusy} onClick={() => onSign(variant)}>
            {isBusy ? 'Potpisivanje...' : 'Potpisi ovu varijantu'}
          </button>
        </div>
      ) : null}
    </article>
  );
}

export default ContractVariantCard;
