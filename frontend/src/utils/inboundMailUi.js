// Dolazna posta na Sredistu (REQ-SW-661): predlozi sporazuma / ujedinjenja iskaču kao dosije.
const OFFERS_OPENED_KEY = (simulationId) => `armiskop:offers-opened:${simulationId}`;
const OPEN_INBOUND_MAIL_EVENT = 'armiskop:open-inbound-mail';

function requestOpenInboundMail() {
  globalThis.dispatchEvent?.(new CustomEvent(OPEN_INBOUND_MAIL_EVENT));
}

function readLastOffersOpenedTurn(simulationId) {
  try {
    return globalThis.sessionStorage?.getItem(OFFERS_OPENED_KEY(simulationId)) ?? null;
  } catch {
    return null;
  }
}

function writeLastOffersOpenedTurn(simulationId, turnNumber) {
  try {
    globalThis.sessionStorage?.setItem(OFFERS_OPENED_KEY(simulationId), String(turnNumber));
  } catch {
    // Bez skladista red se moze otvoriti i ponovo.
  }
}

function shouldAutoOpenMail({ turnNumber, lastOpenedTurn, count }) {
  return count > 0 && Number.isFinite(Number(turnNumber)) && Number(turnNumber) !== Number(lastOpenedTurn);
}

export {
  OPEN_INBOUND_MAIL_EVENT,
  readLastOffersOpenedTurn,
  requestOpenInboundMail,
  shouldAutoOpenMail,
  writeLastOffersOpenedTurn
};
