import { WAR_RELATION_THRESHOLD } from './independencePolicy.js';
import { INDEPENDENCE_DESIRE } from './memberStancePolicy.js';
import { describeVetoedBy } from './vetoDescription.js';
import { seatsOf, sumSeats } from './memberSeatsPolicy.js';

// Glasanje članica o odgovoru na proglasenje nezavisnosti (REQ-SW-802): ciste funkcije.
// Glasaju sve preostale clanice; odlucuje prosta vecina datih glasova, kod izjednacenja zbir vojne snage po strani.
const INDEPENDENCE_VOTE_KIND = 'independence_vote';
const INDEPENDENCE_VOTE = Object.freeze({ PEACEFUL: 'peaceful', WAR: 'war', OPEN: 'open', ABSTAIN: 'abstain' });

// AI clanica: skor mira = odnos sa republikom + srodnost + separatizam clanice − teznja jacoj KF.
// Mir kada skor nije ispod praga rata KF (isti prag kao odgovor KF po odnosu, REQ-SW-745).
const VOTE_PEACE_MIN = WAR_RELATION_THRESHOLD;
const SAME_NATION_PEACE_BONUS = 20;
// (zelja za nezavisnoscu − 40) * 0.5: separatisticka clanica razumije izlazak (−20..+30).
const DESIRE_PEACE_WEIGHT = 0.5;
// powerBias * 0.5: clanica koja hoce jacu KF brani cjelinu (−25..+25 ka ratu).
const POWER_BIAS_WAR_WEIGHT = 0.5;

const VOTE_LABELS = Object.freeze({ peaceful: 'mirni razlaz', war: 'rat' });

function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function scoreIndependencePeace({ relation = 0, sameNation = false, powerBias = 0, independenceDesire = INDEPENDENCE_DESIRE.default } = {}) {
  return number(relation)
    + (sameNation ? SAME_NATION_PEACE_BONUS : 0)
    + (number(independenceDesire, INDEPENDENCE_DESIRE.default) - INDEPENDENCE_DESIRE.default) * DESIRE_PEACE_WEIGHT
    - number(powerBias) * POWER_BIAS_WAR_WEIGHT;
}

// Igrac glasa sam (peaceful / war / open); bez glasa je uzdrzan. AI ne glasa umjesto igraca.
function resolveIndependenceVote(member = {}) {
  if (member.isPlayer) return member.playerVote ?? INDEPENDENCE_VOTE.ABSTAIN;
  if (member.atWar) return INDEPENDENCE_VOTE.WAR;
  return scoreIndependencePeace(member) >= VOTE_PEACE_MIN ? INDEPENDENCE_VOTE.PEACEFUL : INDEPENDENCE_VOTE.WAR;
}

// Ishod: vecina datih glasova (u poslanicima, REQ-SW-897); izjednaceno -> jaca strana po zbiru snage; bez glasova ili sa istom snagom -> null
// (tada vazi dosadasnji odgovor konfederacije).
function resolveOutcome({ peaceful, war, peacefulStrength, warStrength }) {
  if (peaceful + war === 0) return { outcome: null, decidedBy: 'none' };
  if (peaceful !== war) return { outcome: peaceful > war ? INDEPENDENCE_VOTE.PEACEFUL : INDEPENDENCE_VOTE.WAR, decidedBy: 'majority' };
  if (peacefulStrength === warStrength) return { outcome: null, decidedBy: 'none' };
  return { outcome: peacefulStrength > warStrength ? INDEPENDENCE_VOTE.PEACEFUL : INDEPENDENCE_VOTE.WAR, decidedBy: 'strength' };
}

// members: [{ stateId, name, isPlayer, playerVote, relation, sameNation, powerBias, independenceDesire, atWar, strength }]
function tallyIndependenceVotes(members = []) {
  const ballots = members.map((member) => ({
    ...member, seats: seatsOf(member), strength: Math.max(0, number(member.strength)), vote: resolveIndependenceVote(member)
  }));
  const of = (vote) => ballots.filter((ballot) => ballot.vote === vote);
  const seatsFor = (vote) => sumSeats(of(vote));
  const strengthOf = (vote) => Math.round(of(vote).reduce((sum, ballot) => sum + ballot.strength, 0));
  const counts = {
    peaceful: seatsFor(INDEPENDENCE_VOTE.PEACEFUL),
    war: seatsFor(INDEPENDENCE_VOTE.WAR),
    peacefulStrength: strengthOf(INDEPENDENCE_VOTE.PEACEFUL),
    warStrength: strengthOf(INDEPENDENCE_VOTE.WAR)
  };
  return {
    ballots,
    total: sumSeats(ballots),
    ...counts,
    cast: counts.peaceful + counts.war,
    open: seatsFor(INDEPENDENCE_VOTE.OPEN),
    abstain: seatsFor(INDEPENDENCE_VOTE.ABSTAIN),
    ...resolveOutcome(counts)
  };
}

function namesOf(tally, vote) {
  return tally.ballots.filter((ballot) => ballot.vote === vote).map((ballot) => ballot.name);
}

function describeIndependenceVotes(tally) {
  if (!tally?.cast) return 'Glasanje članica: nema datih glasova, odgovor bira konfederacija.';
  const sides = [
    `za mir ${tally.peaceful}${tally.peaceful ? ` (${namesOf(tally, 'peaceful').join(', ')})` : ''}`,
    `za rat ${tally.war}${tally.war ? ` (${namesOf(tally, 'war').join(', ')})` : ''}`
  ].join(', ');
  const skipped = tally.open + tally.abstain ? `; bez glasa ${tally.open + tally.abstain}` : '';
  if (tally.decidedBy === 'veto') {
    return `Glasanje članica: ${sides}${skipped}. Ishod je oboren: ${describeVetoedBy(tally)}; važi ${VOTE_LABELS[tally.outcome]}.`;
  }
  if (tally.decidedBy === 'majority') return `Glasanje članica: ${sides}${skipped}. Većina odlučuje: ${VOTE_LABELS[tally.outcome]}.`;
  const strength = `snaga mir ${tally.peacefulStrength} : rat ${tally.warStrength}`;
  if (tally.decidedBy === 'strength') return `Glasanje članica: ${sides}${skipped}. Izjednačeno; jače članice (${strength}) odlučuju: ${VOTE_LABELS[tally.outcome]}.`;
  return `Glasanje članica: ${sides}${skipped}. Izjednačeno i po snazi (${strength}); odgovor bira konfederacija.`;
}

// Sazetak za krizu i hroniku (bez ulaznih podataka AI pravila).
function summarizeIndependenceVotes(tally) {
  return {
    outcome: tally.outcome,
    decidedBy: tally.decidedBy,
    peaceful: tally.peaceful,
    war: tally.war,
    vetoedBy: tally.vetoedBy ?? null,
    peacefulStrength: tally.peacefulStrength,
    warStrength: tally.warStrength,
    ballots: tally.ballots.map((ballot) => ({ stateId: ballot.stateId, name: ballot.name, vote: ballot.vote, seats: ballot.seats, player: Boolean(ballot.isPlayer) }))
  };
}

export {
  DESIRE_PEACE_WEIGHT,
  INDEPENDENCE_VOTE,
  INDEPENDENCE_VOTE_KIND,
  POWER_BIAS_WAR_WEIGHT,
  SAME_NATION_PEACE_BONUS,
  VOTE_PEACE_MIN,
  describeIndependenceVotes,
  resolveIndependenceVote,
  scoreIndependencePeace,
  summarizeIndependenceVotes,
  tallyIndependenceVotes
};
