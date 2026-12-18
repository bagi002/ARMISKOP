import { EMBASSY_MAX_LEVEL } from '../../../shared/diplomacy/index.js';

function formatEffect(value) {
  const rounded = Math.round(Number(value || 0) * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${String(rounded).replace('.', ',')}`;
}

// Razlozi promjene odnosa u sljedecem potezu (REQ-SW-654), samo oni koji nisu nula.
function describeForecast(forecast) {
  if (!forecast) return [];
  return [
    ['decay', 'blijedi ka nuli', forecast.decay],
    ['treaties', 'sporazumi', forecast.treaties],
    ['occupation', 'okupirani gradovi', forecast.occupation],
    ['disputes', 'sporni gradovi', forecast.disputes],
    ['embassies', 'diplomate', forecast.embassies]
  ].filter(([, , value]) => Math.abs(value) >= 0.005).map(([key, label, value]) => ({ key, label, value, text: formatEffect(value) }));
}

// GM bira posiljaoca iz svih drzava, igrac iz svojih; domacin ne salje sam sebi.
function resolveEmbassySenders({ usesSeats, ownedStates = [], states = [], hostId }) {
  const source = usesSeats ? ownedStates : states.filter((state) => !state.isUnEntity);
  return source.filter((state) => Number(state.id) !== Number(hostId)).map((state) => ({ id: Number(state.id), name: state.name }));
}

function resolveSelectedSender(senders, requested) {
  return senders.find((state) => state.id === Number(requested)) ?? senders[0] ?? null;
}

// Puna stranica domacina (GM ili druga moja drzava) ima ambasadu na kartici Odnosi, tudja odmah na pregledu.
function embassyPath(simulationId, { hostId, senderId, hasFullPage }) {
  return `/simulations/${simulationId}/states/${hostId}?${hasFullPage ? 'tab=relations&' : ''}from=${senderId}`;
}

export { EMBASSY_MAX_LEVEL, describeForecast, embassyPath, formatEffect, resolveEmbassySenders, resolveSelectedSender };
