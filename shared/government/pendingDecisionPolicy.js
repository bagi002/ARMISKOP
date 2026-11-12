// Odluke koje cekaju potvrdu (REQ-SW-378): statusi i rok (vidljiva u potezu T, istice u obracunu poteza T + 1).
const PENDING_DECISION_STATUS = Object.freeze({
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  REJECTED: 'rejected',
  EXPIRED: 'expired',
  FAILED: 'failed'
});

const PENDING_DECISION_STATUS_LABELS = Object.freeze({
  pending: 'Ceka potvrdu',
  confirmed: 'Potvrdjena',
  rejected: 'Odbijena',
  expired: 'Istekla',
  failed: 'Nije izvrsena'
});

const PENDING_DECISION_VALID_TURNS = 1;

function resolvePendingExpiry(visibleTurn) {
  return Number(visibleTurn) + PENDING_DECISION_VALID_TURNS;
}

export { PENDING_DECISION_STATUS, PENDING_DECISION_STATUS_LABELS, PENDING_DECISION_VALID_TURNS, resolvePendingExpiry };
