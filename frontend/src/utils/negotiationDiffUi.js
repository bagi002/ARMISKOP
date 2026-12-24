import { SCHEDULE_LABELS, currentCounterValue } from './negotiationChangeUi';
import { formatInteger, formatMoney, formatPercent, formatTurn, formatTurnMonth } from './procurementUi';

// Poređenje ponude kompanije i moje kontraponude (REQ-SW-1386). Iznosi moje strane su orijentacioni: računaju se
// po cijeni iz izabrane varijante, a tačnu cijenu i rok daje kompanija u odgovoru.

const EPSILON = 0.0005;

function numberOr(value, fallback) {
  const number = Number(value);
  return value === '' || value === null || value === undefined || !Number.isFinite(number) ? fallback : number;
}

// Plaća se odmah = cijela roba predata pri potpisu + avans na kasnije serije.
function estimatePayNow(variant, unitPrice, quantity, advanceShare) {
  const offered = variant.batches.filter((batch) => batch.atSigning).reduce((sum, batch) => sum + Number(batch.quantity), 0);
  const atSigning = Math.min(offered, quantity) * unitPrice;
  return atSigning + advanceShare * Math.max(0, quantity * unitPrice - atSigning);
}

// Uslovi koje tražim: izabrani uslov nosi vrijednost iz polja, a ostali ono što je već traženo ili ponuđeno.
function resolveMyTerms(negotiation, variant, parameter, value) {
  const wanted = (key) => (key === parameter ? value : currentCounterValue(negotiation, key));
  const deadline = parameter === 'deliveryByTurn' ? value : negotiation.desired?.deliveryByTurn;
  const share = parameter === 'advanceShare' ? numberOr(value, null) / 100 : negotiation.desired?.advanceShare;
  return {
    quantity: numberOr(wanted('quantity'), variant.quantity),
    advanceShare: numberOr(share, variant.advanceShare),
    discount: numberOr(wanted('requestedDiscount'), 0) / 100,
    deadline: numberOr(deadline, null),
    schedule: wanted('scheduleKind')
  };
}

function signed(delta, format) {
  if (Math.abs(delta) < EPSILON) return 'isto';
  return `${delta > 0 ? '+' : '−'}${format(Math.abs(delta))}`;
}

function describeDeadlineGap(mine, offered) {
  if (mine === null || mine === offered) return 'isto';
  const count = Math.abs(mine - offered);
  return `${count} ${count % 10 === 1 && count % 100 !== 11 ? 'potez' : 'poteza'} ${mine < offered ? 'ranije' : 'kasnije'}`;
}

// tone: good = povoljnije za kupca, bad = nepovoljnije. Razlika uvijek nosi i znak ili riječ.
function toneOf(delta, lowerIsBetter = true) {
  if (Math.abs(delta) < EPSILON) return null;
  return (delta < 0) === lowerIsBetter ? 'good' : 'bad';
}

function buildNegotiationDiff({ negotiation, variant, parameter, value, timeline }) {
  if (!variant) return [];
  const mine = resolveMyTerms(negotiation, variant, parameter, value);
  const offeredDiscount = Number(negotiation.discount ?? 0);
  const unit = Number(variant.totalValue) / Math.max(1, Number(variant.quantity));
  const myUnit = unit * ((1 - mine.discount) / Math.max(EPSILON, 1 - offeredDiscount));
  const total = myUnit * mine.quantity;
  // Serije nemaju istu cijenu, pa procjena po prosjeku odstupa od stvarne uplate; mjeri se samo promjena te procjene.
  const offeredEstimate = estimatePayNow(variant, unit, Number(variant.quantity), Number(variant.advanceShare));
  const payNow = Math.max(0, Number(variant.payNow) + estimatePayNow(variant, myUnit, mine.quantity, mine.advanceShare) - offeredEstimate);
  const lastTurn = Number(variant.lastDeliveryTurn);
  const batchTurns = new Set(variant.batches.map((batch) => batch.dueTurn)).size;
  const pieces = (amount) => `${formatInteger(amount)} kom`;
  const share = (amount) => formatPercent(amount, 0);
  const row = (key, label, offer, own, delta, format, extra = {}) => ({
    key, label, offer: format(offer), mine: format(own), diff: signed(delta, format), tone: toneOf(delta), changed: Math.abs(delta) >= EPSILON, ...extra
  });
  return [
    row('total', 'Ukupna cijena', Number(variant.totalValue), total, Math.round(total - Number(variant.totalValue)), formatMoney, { main: true, estimate: true, tone: null }),
    {
      key: 'deadline', label: 'Posljednja isporuka', offer: formatTurn(lastTurn, timeline), main: true,
      mine: mine.deadline === null ? 'bez traženog roka' : formatTurn(mine.deadline, timeline), diff: describeDeadlineGap(mine.deadline, lastTurn),
      tone: mine.deadline === null || mine.deadline === lastTurn ? null : mine.deadline < lastTurn ? 'good' : 'bad',
      changed: mine.deadline !== null && mine.deadline !== lastTurn
    },
    row('quantity', 'Količina', Number(variant.quantity), mine.quantity, mine.quantity - Number(variant.quantity), pieces, { tone: null }),
    row('unit', 'Cijena po komadu', unit, myUnit, Math.round(myUnit - unit), formatMoney, { estimate: true }),
    row('payNow', 'Plaća se odmah', Number(variant.payNow), payNow, Math.round(payNow - Number(variant.payNow)), formatMoney, { estimate: true }),
    row('advance', 'Avans na kasnije serije', Number(variant.advanceShare), mine.advanceShare, mine.advanceShare - Number(variant.advanceShare), share),
    row('discount', 'Popust', offeredDiscount, mine.discount, mine.discount - offeredDiscount, (amount) => formatPercent(amount), { tone: toneOf(mine.discount - offeredDiscount, false) }),
    {
      key: 'schedule', label: 'Dinamika', offer: batchTurns > 1 ? `${batchTurns} isporuke` : 'jedna isporuka', mine: SCHEDULE_LABELS[mine.schedule] ?? mine.schedule,
      diff: mine.schedule === 'all_at_once' && batchTurns > 1 ? 'jedan termin' : 'isto', tone: null,
      changed: mine.schedule === 'all_at_once' && batchTurns > 1
    }
  ];
}

// Ponuda važi do kraja poteza expiresTurn (server je gasi tek u sljedećem obračunu).
function describeOfferDeadline(expiresTurn, timeline) {
  if (!timeline || expiresTurn === null || expiresTurn === undefined) return null;
  const left = Number(expiresTurn) - Number(timeline.turn);
  if (left < 0) return { text: 'Ponuda je istekla', urgent: true };
  if (left === 0) return { text: 'Ističe na kraju ovog poteza', urgent: true };
  if (left === 1) return { text: `Ističe na kraju sljedećeg poteza (${formatTurnMonth(expiresTurn, timeline)})`, urgent: false };
  return { text: `Ističe ${formatTurn(expiresTurn, timeline)}`, urgent: false };
}

// Prva uplata ide pri potpisu, a ostale po roku; u potpisanom ugovoru plaćene rate nose „plaćeno“.
function describePayments({ payments = [], isSigned = false, installments = [], timeline }) {
  let seq = 0;
  return payments.map((payment, index) => {
    if (payment.kind !== 'installment' && index === 0) return { key: index, when: isSigned ? 'plaćeno pri potpisu' : 'pri potpisu', amount: payment.amount };
    seq += 1;
    const paid = isSigned && installments.find((entry) => Number(entry.seq) === seq)?.status === 'paid';
    return { key: index, when: paid ? 'plaćeno' : formatTurn(payment.dueTurn, timeline), amount: payment.amount };
  });
}

export { buildNegotiationDiff, describeOfferDeadline, describePayments };
