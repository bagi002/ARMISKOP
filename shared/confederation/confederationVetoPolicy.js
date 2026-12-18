import { describeVetoedBy } from './vetoDescription.js';
import { VOTE_PEACE_MIN, scoreIndependencePeace } from './independenceVotePolicy.js';

// Pravo veta clanice KF (REQ-SW-897): svaka republika jednom u dvije godine moze vetom oboriti jednu odluku
// konfederacije (prijem clanice, odgovor na nezavisnost), bez obzira na ishod glasanja.
const VETO_COOLDOWN_MONTHS = 24;
const VETO_SUBJECT = Object.freeze({ JOIN: 'join', INDEPENDENCE: 'independence', DISSOLUTION: 'dissolution' });

// AI republika koristi veto samo kada joj odluka jako steti:
//  - prijem: kandidat je u ratu sa njom ili je njena podrska kandidatu do JOIN_VETO_SUPPORT_MAX;
//  - nezavisnost: ishod je suprotan njenom stavu, a njen skor mira je bar INDEPENDENCE_VETO_MARGIN od praga.
const JOIN_VETO_SUPPORT_MAX = -50;
const INDEPENDENCE_VETO_MARGIN = 70;

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// monthsPerTurn: duzina poteza po kalendaru igre (backend: NEXT_TURN_MONTH_INCREMENT).
function vetoCooldownTurns(monthsPerTurn) {
  return Math.max(1, Math.ceil(VETO_COOLDOWN_MONTHS / Math.max(1, number(monthsPerTurn) || 1)));
}

function resolveVetoStatus({ lastVetoTurn = null, turnNumber = 0, cooldownTurns }) {
  if (lastVetoTurn === null || lastVetoTurn === undefined) return { available: true, availableFromTurn: null, lastVetoTurn: null };
  const availableFromTurn = number(lastVetoTurn) + cooldownTurns;
  return { available: number(turnNumber) >= availableFromTurn, availableFromTurn, lastVetoTurn: number(lastVetoTurn) };
}

function byMarginThenId(left, right) {
  return right.margin - left.margin || left.ballot.stateId - right.ballot.stateId;
}

const isAiBallot = (ballot) => !ballot.isPlayer && (ballot.playerVote === null || ballot.playerVote === undefined);

// Prijem koji prolazi, a jako steti AI clanici. eligible: skup stateId sa raspolozivim vetom.
function pickAiJoinVeto(tally, eligible) {
  if (!tally?.passed) return null;
  const candidates = tally.ballots
    .filter((ballot) => isAiBallot(ballot) && eligible.has(ballot.stateId))
    .map((ballot) => ({ ballot, margin: ballot.atWar ? Infinity : -number(ballot.support ?? ballot.relation) }))
    .filter(({ ballot, margin }) => ballot.atWar || -margin <= JOIN_VETO_SUPPORT_MAX)
    .sort(byMarginThenId);
  return candidates.length ? { stateId: candidates[0].ballot.stateId, blocked: 'yes' } : null;
}

// Ishod glasanja o nezavisnosti suprotan stavu AI clanice, uz jak stav (ili rat sa republikom).
function pickAiIndependenceVeto(tally, eligible) {
  if (!tally?.outcome) return null;
  const candidates = tally.ballots
    .filter((ballot) => isAiBallot(ballot) && eligible.has(ballot.stateId) && ballot.vote !== tally.outcome)
    .map((ballot) => ({ ballot, margin: ballot.atWar ? Infinity : Math.abs(scoreIndependencePeace(ballot) - VOTE_PEACE_MIN) }))
    .filter(({ margin }) => margin >= INDEPENDENCE_VETO_MARGIN)
    .sort(byMarginThenId);
  return candidates.length ? { stateId: candidates[0].ballot.stateId, blocked: tally.outcome } : null;
}

// vetoes: [{ memberStateId, blocked }]. Veto obara prijem bez obzira na broj glasova.
function applyJoinVetoes(tally, vetoes = [], nameOf = () => null) {
  if (!vetoes.length) return tally;
  const vetoedBy = vetoes.map((veto) => ({ stateId: veto.memberStateId, name: nameOf(veto.memberStateId) }));
  return { ...tally, passed: false, canPass: false, vetoedBy };
}

const OPPOSITE = Object.freeze({ peaceful: 'war', war: 'peaceful' });

// Veto na ishod glasanja o nezavisnosti: ako je ishod ono sto je clanica blokirala, vazi suprotan odgovor.
function applyIndependenceVetoes(tally, vetoes = [], nameOf = () => null) {
  const hit = vetoes.find((veto) => veto.blocked && veto.blocked === tally.outcome);
  if (!hit) return tally;
  return {
    ...tally,
    outcome: OPPOSITE[tally.outcome],
    decidedBy: 'veto',
    vetoedBy: [{ stateId: hit.memberStateId, name: nameOf(hit.memberStateId), blocked: hit.blocked }]
  };
}

export {
  INDEPENDENCE_VETO_MARGIN,
  JOIN_VETO_SUPPORT_MAX,
  VETO_COOLDOWN_MONTHS,
  VETO_SUBJECT,
  applyIndependenceVetoes,
  applyJoinVetoes,
  pickAiIndependenceVeto,
  pickAiJoinVeto,
  resolveVetoStatus,
  vetoCooldownTurns
};
