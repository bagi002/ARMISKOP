import { FRIENDLY_SPLIT_RELATION, WAR_SUPERIORITY_MIN } from './independenceWarPolicy.js';
import { SEPARATIST_DESIRE_MIN } from './memberStancePolicy.js';

// Pogodan trenutak za nezavisnost (REQ-SW-787, Issue #156). Nema perioda cekanja: republika moze uvijek
// proglasiti nezavisnost, a AI republika bira trenutak kada je KF zauzeta ili slaba.
const SECESSION_OPPORTUNITY = Object.freeze({
  desireMin: SEPARATIST_DESIRE_MIN,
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
  if (returnedTurn !== null && !weak) return null;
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
function wantsOpportuneSecession({ independenceDesire, relation }) {
  return Number(independenceDesire) >= SECESSION_OPPORTUNITY.desireMin
    && Number(relation) < SECESSION_OPPORTUNITY.relationBelow;
}

export { SECESSION_OPPORTUNITY, findSecessionOpportunity, wantsOpportuneSecession };
