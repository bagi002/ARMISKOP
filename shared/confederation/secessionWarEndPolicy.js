import { hasDecisiveLead } from '../government/peacePolicy.js';

// Kraj rata za nezavisnost (Issue #322, REQ-SW-845..847): republika duze odbija povratak u KF,
// KF posle predugog rata priznaje nezavisnost, a lobiranje republike skracuje to cekanje. Ciste funkcije.
// Potez traje 3 mjeseca.

// Republika ne prihvata povratak prije ovoliko poteza rata (2 godine), osim kod sloma.
const REPUBLIC_MIN_RESIST_TURNS = 8;
// Prag izgubljene teritorije republike = prag premijera (podrazumijevano 20%) + 30 p.p., najvise 90%.
const REPUBLIC_LOSS_THRESHOLD_BONUS = 30;
const REPUBLIC_LOSS_THRESHOLD_MAX = 90;
// Slom: KF drzi bar ovoliko % zvanicne teritorije republike; tada republika odustaje bez cekanja.
const REPUBLIC_COLLAPSE_PERCENT = 90;
// KF prihvata nezavisnost kada rat traje bar ovoliko poteza (3 godine, kao "predug" rat ustanka od 36 mjeseci).
const CONFEDERATION_WAR_FATIGUE_TURNS = 12;
// Svaki izvor podrske republici (UN ili druga republika) skracuje cekanje KF za 1 potez, najvise 4.
const LOBBY_MAX_TURN_REDUCTION = 4;
// Druga republika podrzava republiku u ratu kada joj je odnos sa njom bar ovoliki.
const LOBBY_SUPPORT_RELATION = 25;
// Lobiranje: republika u ratu svaki potez popravlja odnos sa drugim republikama za ovoliko.
const LOBBY_RELATION_DELTA = 3;
// UN politika republike u ratu za nezavisnost: trazi clanstvo, mandat, misiju i sankcije bez obzira na mandat.
const SECESSION_UN_LOBBY_PARAMS = Object.freeze({
  joinUn: true, proposeWarMandate: true, proposePeacekeeping: true, proposeSanctions: true, autoProposeInConflict: true
});

function occupiedPercent(front) {
  return front.ourTerritory > 0 ? (100 * front.theyHold) / front.ourTerritory : 0;
}

// Gubimo front kada protivnik drzi vise nasih celija nego mi njegovih, bez visestruke nadmoci, preko praga.
function isLosingFrontAt(front, percent) {
  return front.theyHold > front.weHold
    && !hasDecisiveLead(front.ourPoints, front.theirPoints)
    && front.ourTerritory > 0
    && front.theyHold * 100 >= front.ourTerritory * percent;
}

function republicLossThreshold(params) {
  return Math.min(REPUBLIC_LOSS_THRESHOLD_MAX, (Number(params.lostTerritoryPercent) || 0) + REPUBLIC_LOSS_THRESHOLD_BONUS);
}

// role: 'republic' | 'confederation'; front iz ugla te strane; duration: potezi rata.
// Vraca { losing, threshold, reason }. KF koristi prag premijera kao i do sada.
function assessSecessionLoss({ role, front, duration = 0 }, params) {
  const base = Number(params.lostTerritoryPercent) || 0;
  if (role !== 'republic') return { losing: isLosingFrontAt(front, base), threshold: base, reason: null };
  const percent = occupiedPercent(front);
  if (front.ourTerritory > 0 && percent >= REPUBLIC_COLLAPSE_PERCENT) {
    return { losing: true, threshold: REPUBLIC_COLLAPSE_PERCENT, reason: `slom: okupirano ${percent.toFixed(1)}% republike` };
  }
  const threshold = republicLossThreshold(params);
  if (duration < REPUBLIC_MIN_RESIST_TURNS) {
    return { losing: false, threshold, reason: `republika se bori tek ${duration} od ${REPUBLIC_MIN_RESIST_TURNS} poteza` };
  }
  return { losing: isLosingFrontAt(front, threshold), threshold, reason: null };
}

function confederationFatigueTurns(lobbySupport = 0) {
  const reduction = Math.min(LOBBY_MAX_TURN_REDUCTION, Math.max(0, Math.floor(Number(lobbySupport) || 0)));
  return CONFEDERATION_WAR_FATIGUE_TURNS - reduction;
}

// KF priznaje nezavisnost kada rat traje dovoljno dugo, a republika jos ne gubi (po svom pragu).
// Vraca { tooLong, turns, reason }.
function assessSecessionWarFatigue({ duration = 0, lobbySupport = 0, republicLosing = false }) {
  const turns = confederationFatigueTurns(lobbySupport);
  if (republicLosing) return { tooLong: false, turns, reason: 'republika gubi rat; KF čeka njenu predaju' };
  if (duration < turns) return { tooLong: false, turns, reason: `rat traje ${duration} od ${turns} poteza do priznanja` };
  const lobby = lobbySupport > 0 ? `, podrška republici ${lobbySupport}` : '';
  return { tooLong: true, turns, reason: `rat traje ${duration} poteza (prag ${turns}${lobby}); KF prihvata nezavisnost` };
}

// Izvori podrske: mandat UN vojske za republiku, mirovna misija UN u ratu i svaka druga republika sa odnosom >= 25.
function countLobbySupport({ unMandate = false, unPeacekeeping = false, republicRelations = [] }) {
  const republics = republicRelations.filter((relation) => Number(relation) >= LOBBY_SUPPORT_RELATION).length;
  return (unMandate ? 1 : 0) + (unPeacekeeping ? 1 : 0) + republics;
}

export {
  CONFEDERATION_WAR_FATIGUE_TURNS,
  LOBBY_MAX_TURN_REDUCTION,
  LOBBY_RELATION_DELTA,
  LOBBY_SUPPORT_RELATION,
  REPUBLIC_COLLAPSE_PERCENT,
  REPUBLIC_LOSS_THRESHOLD_BONUS,
  REPUBLIC_LOSS_THRESHOLD_MAX,
  REPUBLIC_MIN_RESIST_TURNS,
  SECESSION_UN_LOBBY_PARAMS,
  assessSecessionLoss,
  assessSecessionWarFatigue,
  confederationFatigueTurns,
  countLobbySupport,
  isLosingFrontAt,
  republicLossThreshold
};
