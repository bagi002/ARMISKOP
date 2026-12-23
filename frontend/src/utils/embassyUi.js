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

// Korist ambasade u odnosu po potezu (REQ-SW-1391), brojevima koje je izracunao server.
function describeEmbassyBenefit({ level, benefit }) {
  if (!benefit) return [];
  const { engineerName, firstTurn, perTurn, upgrade } = benefit;
  const who = engineerName ? `${engineerName} kao diplomata` : 'Diplomata bez iskustva';
  const lines = [`${who} donosi ${formatEffect(perTurn)} odnosa po potezu, prvi potez ${formatEffect(firstTurn)}.`];
  if (!level) return [...lines, 'Prvi nivo otvara mjesto za jednog diplomatu.'];
  if (upgrade) {
    lines.push(`Nivo ${upgrade.level} otvara još jedno mjesto, a isti diplomata donosi ${formatEffect(upgrade.perTurn)}.`);
    if (upgrade.staffNow > 0) lines.push(`Diplomate koje su već tu donose ${formatEffect(upgrade.staffNext)} umjesto ${formatEffect(upgrade.staffNow)}.`);
  }
  return lines;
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

export { EMBASSY_MAX_LEVEL, describeEmbassyBenefit, describeForecast, embassyPath, formatEffect, resolveEmbassySenders, resolveSelectedSender };
