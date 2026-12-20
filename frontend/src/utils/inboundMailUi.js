// Dolazna posta na Sredistu (REQ-SW-661): predlozi sporazuma / ujedinjenja iskaču kao dosije.
const OFFERS_OPENED_KEY = (simulationId) => `armiskop:offers-opened:${simulationId}`;
const OPEN_INBOUND_MAIL_EVENT = 'armiskop:open-inbound-mail';
const MAIL_PARAM = 'posta';

// Bez oznake otvara cijeli red od prve ponude; sa oznakom samo tu ponudu (REQ-SW-954).
function requestOpenInboundMail(itemId = null) {
  globalThis.dispatchEvent?.(new CustomEvent(OPEN_INBOUND_MAIL_EVENT, { detail: { itemId } }));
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

function readMailSelection(searchParams) {
  return searchParams?.get?.(MAIL_PARAM) || null;
}

export {
  MAIL_PARAM,
  OPEN_INBOUND_MAIL_EVENT,
  readLastOffersOpenedTurn,
  readMailSelection,
  requestOpenInboundMail,
  shouldAutoOpenMail,
  writeLastOffersOpenedTurn
};
