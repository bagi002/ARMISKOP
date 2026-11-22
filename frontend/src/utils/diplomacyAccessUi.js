// Ko smije sta u diplomatiji (REQ-SW-576): GM sve, igrac samo za svoje drzave. Isto pravilo provjerava i backend.
const OFFER_STATUS_TONES = Object.freeze({ pending: 'gold', accepted: 'green', rejected: 'red', expired: 'neutral', withdrawn: 'neutral' });
const TREATY_STATUS_TONES = Object.freeze({ active: 'green', expired: 'neutral', cancelled: 'neutral', broken: 'red' });

function owns(access, stateId) {
  return Boolean(access?.canUseGmTools) || Boolean(access?.ownsState?.(stateId));
}

// Prihvati/Odbij za primaoca, Povuci za posiljaoca (poziv saveznika u rat se ne povlaci).
function resolveOfferActions(offer, access) {
  if (offer?.status !== 'pending') return { accept: false, reject: false, withdraw: false };
  const answer = owns(access, offer.toStateId);
  return {
    accept: answer,
    reject: answer,
    withdraw: offer.kind !== 'alliance_call' && owns(access, offer.fromStateId)
  };
}

// Drzava koja najavljuje raskid saveza ili null kada raskid nije moguc ili dozvoljen.
function resolveTreatyCancelState(treaty, access, actingStateId = null) {
  if (treaty?.status !== 'active' || treaty.kind !== 'alliance' || treaty.noticeTurn !== null) return null;
  const parties = [treaty.stateAId, treaty.stateBId];
  if (access?.canUseGmTools) return parties.includes(actingStateId) ? actingStateId : treaty.stateAId;
  if (parties.includes(actingStateId) && owns(access, actingStateId)) return actingStateId;
  return parties.find((stateId) => owns(access, stateId)) ?? null;
}

// Ujedinjenje (REQ-SW-643): pripajana drzava odgovara, domacin povlaci.
function resolveUnificationActions(offer, access) {
  return resolveOfferActions({ status: offer?.status, fromStateId: offer?.hostStateId, toStateId: offer?.absorbedStateId }, access);
}

function canSendFrom(stateId, access) {
  return owns(access, stateId);
}

function resolveOfferTone(status) {
  return OFFER_STATUS_TONES[status] ?? 'neutral';
}

function resolveTreatyTone(status) {
  return TREATY_STATUS_TONES[status] ?? 'neutral';
}

export { canSendFrom, resolveOfferActions, resolveOfferTone, resolveTreatyCancelState, resolveTreatyTone, resolveUnificationActions };
