import { useEffect, useState } from 'react';
import { formatInteger, formatMoney, formatPercent, formatTurn } from '../../utils/procurementUi';
import { GameButton } from '../ui';
import ProcurementNotice from './ProcurementNotice';
import VariantBatches from './VariantBatches';

// Roba predata pri potpisu placa se cela; avans se odnosi samo na kasnije serije.
function describePayNow(variant) {
  if (!variant.batches.some((batch) => !batch.atSigning)) return 'cijeli iznos';
  const atSigning = variant.batches.filter((batch) => batch.atSigning)
    .reduce((sum, batch) => sum + Number(batch.quantity) * Number(batch.unitPrice), 0);
  const advance = Math.max(0, Number(variant.payNow) - atSigning);
  const share = `avans ${formatPercent(variant.advanceShare, 0)}`;
  return atSigning > 0 && advance > 0.5 ? `roba ${formatMoney(atSigning)} + ${share} ${formatMoney(advance)}` : share;
}

// Izabrana varijanta: uplata, cijena po komadu, isporuka i dugme za potpis (REQ-SW-161, REQ-SW-1463). Ime, ukupna cijena,
// količina i posljednja isporuka su na izboru iznad. Busy stanje nosi samo dugme varijante koja se potpisuje (REQ-SW-1051).
function ContractVariantCard({ variant, timeline, canSign, isBusy, onSign, buyerBudget, isSigned = false, installments = [], showBatches, onToggleBatches }) {
  const [isSigning, setSigning] = useState(false);
  useEffect(() => { if (!isBusy) setSigning(false); }, [isBusy]);
  const exceedsBudget = buyerBudget != null && Number(variant.payNow) > Number(buyerBudget);
  const isShort = variant.quantity < variant.requestedQuantity;
  const isLater = variant.requestedDeliveryTurn != null && variant.lastDeliveryTurn > variant.requestedDeliveryTurn;
  return (
    <>
      <article className="procurement-variant-card negotiation-side-scroll" aria-label={variant.label}>
        {variant.reason ? <p className="ui-muted">{variant.reason}</p> : null}
        <dl className="procurement-variant-facts">
          <div className="is-main">
            <dt>Plaća se odmah</dt>
            <dd className={exceedsBudget ? 'procurement-negative' : undefined}>{formatMoney(variant.payNow)}</dd>
            <small className="ui-muted">{describePayNow(variant)}</small>
          </div>
          <div><dt>Prosječno po komadu</dt><dd>{formatMoney(Number(variant.totalValue) / Math.max(1, Number(variant.quantity)))}</dd></div>
          <div><dt>Prva isporuka</dt><dd>{formatTurn(variant.firstDeliveryTurn, timeline)}</dd></div>
        </dl>
        {isShort || isLater ? (
          <ProcurementNotice tone="gold">
            Odstupa od zahtjeva: {[
              isShort ? `${formatInteger(variant.quantity)} od traženih ${formatInteger(variant.requestedQuantity)} kom, pa se i zadana raspodjela po jedinicama smanjuje` : '',
              isLater ? `traženi rok je ${formatTurn(variant.requestedDeliveryTurn, timeline)}` : ''
            ].filter(Boolean).join('; ')}.
          </ProcurementNotice>
        ) : null}
        {exceedsBudget ? <ProcurementNotice tone="red">Za uplatu odmah fali {formatMoney(Number(variant.payNow) - Number(buyerBudget))}: u kasi je {formatMoney(buyerBudget)}.</ProcurementNotice> : null}
        <VariantBatches variant={variant} timeline={timeline} isSigned={isSigned} installments={installments} isOpen={showBatches} onToggle={onToggleBatches} />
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
