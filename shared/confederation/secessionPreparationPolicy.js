import { FRIENDLY_SPLIT_RELATION } from './independenceWarPolicy.js';
import { assessSecessionChance } from './secessionCoalitionPolicy.js';

// Priprema AI republike za nezavisnost (Issue #378, REQ-SW-896): republika sa visokom zeljom ne proglasava
// odmah, vec nekoliko poteza postepeno jaca vojsku, cuva finansijsku rezervu i raspore snage na kljucne
// gradove i granicu sa KF. Proglasava kad je spremnost dovoljna, istekne rok pripreme ili se otvori prilika.
const SECESSION_PREPARATION = Object.freeze({
  // Priprema pocinje od ove zelje (ispod praga od 70% za proglasenje) i raste do pune jacine kod 90%.
  desireMin: 60,
  desireFull: 90,
  relationBelow: FRIENDLY_SPLIT_RELATION,
  // Jacina pripreme raste postepeno: pun nivo tek poslije 8 poteza, bez naglih skokova.
  rampTurns: 8,
  // Najduze toliko poteza cekanja zbog nespremnosti; poslije toga proglasava (nema trajnog odlaganja).
  maxTurns: 6,
  // Budzet za odbranu: zelja kase Vojska do +30%, a rezerva do 20% granice zelje (kasa se puni, ne trosi).
  budgetBoost: 0.3,
  reserveShare: 0.2,
  // Spremnost: 65% snaga republike prema KF (cilj 40% ukupne snage), 35% rezerva (cilj 1 prihod poteza).
  forceWeight: 65,
  reserveWeight: 35,
  forceShareTarget: 40,
  reserveTurnsTarget: 1,
  readyMin: 70,
  // Raspored: grad uz granicu sa KF/clanicama do 1.8x tezine, najveci gradovi do 1.5x.
  borderBoost: 0.8,
  keyCityBoost: 0.5,
  keyCities: 3
});

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const round2 = (value) => Math.round(value * 100) / 100;

/**
 * Jacina pripreme 0..1 ili 0 kada republika ne priprema. turnsPrepared: potezi vec zabiljezene pripreme.
 * Kontinuirano raste sa zeljom i postepeno sa potezima (od prvog poteza 1/8).
 */
function resolvePreparationLevel({ independenceDesire, relation, turnsPrepared = 0, player = false }) {
  const rules = SECESSION_PREPARATION;
  if (player || !(Number(independenceDesire) >= rules.desireMin) || !(Number(relation) < rules.relationBelow)) return 0;
  const desireScale = 0.3 + 0.7 * clamp01((Number(independenceDesire) - rules.desireMin) / (rules.desireFull - rules.desireMin));
  const ramp = clamp01((Math.max(0, Number(turnsPrepared) || 0) + 1) / rules.rampTurns);
  return round2(desireScale * ramp);
}

// Zelja kase Vojska: faktor 1 + 0.3 * level i rezerva (iznos) koju kasa drzi i kada vojsci nista ne fali.
function resolvePreparationBudget(level, cap = 0) {
  const rules = SECESSION_PREPARATION;
  const value = clamp01(Number(level) || 0);
  return {
    factor: round2(1 + rules.budgetBoost * value),
    reserve: Math.round(Math.max(0, Number(cap) || 0) * rules.reserveShare * value)
  };
}

/**
 * Spremnost 0..100: snaga republike prema KF (republicPoints, federalPoints) i finansijska rezerva izrazena u prihodima
 * poteza (reserveTurns). Dovoljna je od 70 ili kad istekne rok pripreme (maxTurns). Vraca { score, ready, expired, reason }.
 */
function assessSecessionReadiness({ republicPoints = 0, federalPoints = 0, reserveTurns = 0, turnsPrepared = 0 }) {
  const rules = SECESSION_PREPARATION;
  const share = assessSecessionChance({ republicPoints, federalPoints }).alone;
  const force = clamp01(share / rules.forceShareTarget);
  const reserve = clamp01((Number(reserveTurns) || 0) / rules.reserveTurnsTarget);
  const score = Math.round(rules.forceWeight * force + rules.reserveWeight * reserve);
  const expired = Number(turnsPrepared) >= rules.maxTurns;
  const ready = score >= rules.readyMin || expired;
  const reason = `spremnost ${score}% (snaga prema KF ${share}%, rezerva ${round2(Number(reserveTurns) || 0)} prihoda poteza, priprema ${Math.max(0, Number(turnsPrepared) || 0)}/${rules.maxTurns} poteza)`;
  return { score, ready, expired, reason };
}

export { SECESSION_PREPARATION, assessSecessionReadiness, resolvePreparationBudget, resolvePreparationLevel };
