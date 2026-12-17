import { FRIENDLY_SPLIT_RELATION, WAR_SUPERIORITY_MIN } from './independenceWarPolicy.js';
import { SEPARATIST_DESIRE_MIN } from './memberStancePolicy.js';
import { SECESSION_COALITION } from './secessionCoalitionPolicy.js';

// Pogodan trenutak za nezavisnost (REQ-SW-787, Issue #156). Nema perioda cekanja: republika moze uvijek
// proglasiti nezavisnost, a AI republika bira trenutak kada je KF zauzeta ili slaba.
const SECESSION_OPPORTUNITY = Object.freeze({
  desireMin: SEPARATIST_DESIRE_MIN,
  // Talas nezavisnosti (REQ-SW-839): dok druga clanica ratuje za nezavisnost ili je KF u ratu, priliku koristi
  // i republika koja je tek otvorena ka nezavisnosti.
  cascadeDesireMin: 55,
  // Republika koja je u prijateljskom odnosu sa KF ne koristi tudju krizu.
  relationBelow: FRIENDLY_SPLIT_RELATION,
  // Odlazak druge clanice je prilika jos toliko poteza; rat za nezavisnost dok traje.
  recentSecessionTurns: 4,
  // Ispod ove nadmoci KF ne moze da zapocne rat (REQ-SW-760).
  weakForceRatio: WAR_SUPERIORITY_MIN
});

/**
 * secessions: [{ name, declaredTurn, atWar }] drugih clanica; wars: [{ name, sinceTurn }] u kojima je KF, bez ove republike;
 * returnedTurn: potez posljednjeg prisilnog povratka ili null. Dogadjaj stariji od povratka je vec iskoristena prilika.
 * Vraca razlog ili null.
 */
function findSecessionOpportunity({ secessions = [], wars = [], forceRatio = null, turnNumber, returnedTurn = null }) {
  const weak = forceRatio !== null && forceRatio < SECESSION_OPPORTUNITY.weakForceRatio;
  // Prisilno vracena republika koristi samo dogadjaj noviji od povratka (REQ-SW-839), ne ceka slabost KF.
  const fresh = (turn) => returnedTurn === null || turn > returnedTurn;
  const other = secessions.find((entry) => fresh(entry.declaredTurn)
    && (entry.atWar || turnNumber - entry.declaredTurn <= SECESSION_OPPORTUNITY.recentSecessionTurns));
  if (other) return `${other.name} ${other.atWar ? 'ratuje za nezavisnost' : 'je upravo otisla'}`;
  const war = wars.find((entry) => fresh(entry.sinceTurn));
  if (war) return `konfederacija je u ratu (${war.name})`;
  if (weak) {
    return `konfederacija je slaba (${forceRatio.toFixed(1)}x nase snage)`;
  }
  return null;
}

// Da li clanica po stavu zeli da iskoristi priliku, bez obzira na prag odnosa za redovno proglasenje.
// cascade: prilika je tudji rat (druga clanica ratuje za nezavisnost ili KF ratuje), pa je prag zelje nizi.
// bloc: saveznik iz dogovora je upravo proglasio nezavisnost (REQ-SW-863), prag je jos nizi.
function wantsOpportuneSecession({ independenceDesire, relation, cascade = false, bloc = false }) {
  const desireMin = bloc ? SECESSION_COALITION.waveDesireMin
    : cascade ? SECESSION_OPPORTUNITY.cascadeDesireMin : SECESSION_OPPORTUNITY.desireMin;
  return Number(independenceDesire) >= desireMin && Number(relation) < SECESSION_OPPORTUNITY.relationBelow;
}

export { SECESSION_OPPORTUNITY, findSecessionOpportunity, wantsOpportuneSecession };
