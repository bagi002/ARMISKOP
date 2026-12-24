import { describeVetoedBy } from './vetoDescription.js';
import { INDEPENDENCE_STANCE } from './memberStancePolicy.js';
import { seatsOf, sumSeats } from './memberSeatsPolicy.js';

// Glasanje clanica o prijemu nove clanice konfederacije (REQ-SW-733): ciste funkcije.
// Prijem je rijedak: trazi 2/3 svih clanica, a drzava druge nacije u miru ulazi samo u idealnim uslovima,
// kada je svaka clanica sa njom u dobrim odnosima i odnos sa konfederacijom je bar FOREIGN_MARGIN iznad praga.
const JOIN_VOTE_KIND = 'confederation_join_vote';
const MEMBER_GOOD_RELATION = 50;
const FOREIGN_MARGIN = 20;

// Prijem drzave nastale ustankom protiv clanice (REQ-SW-775): dobar odnos sa napadnutom clanicom umanjuje podrsku,
// a stav prema konfederaciji je pomjera do 10 poena. Ranija podrska strani u ratu vec je u odnosima.
const ATTACKED_RELATION_SHARE = 0.5;
const ATTITUDE_MAX = 10;

function resolveAttitudeShift({ powerBias = 0, independence = null } = {}) {
  if (independence === INDEPENDENCE_STANCE.SEPARATIST) return -ATTITUDE_MAX;
  return Math.max(-ATTITUDE_MAX, Math.min(ATTITUDE_MAX, Number(powerBias) / 5));
}

// Napadnuta clanica glasa samo po svom odnosu sa kandidatom.
function resolveUprisingSupport({ relation, attackedRelation = 0, isAttacked = false, stance }) {
  if (isAttacked) return relation;
  return relation - Math.max(0, attackedRelation) * ATTACKED_RELATION_SHARE + resolveAttitudeShift(stance);
}

// Glas igraca (yes / no / open) ima prednost; AI clanica je za samo uz dobar odnos i bez medjusobnog rata.
// support: odnos poslije ustanka (REQ-SW-775); bez ustanka vazi sam odnos.
function resolveMemberVote({ relation, support = relation, atWar = false, playerVote = null }) {
  if (playerVote) return playerVote;
  return !atWar && support >= MEMBER_GOOD_RELATION ? 'yes' : 'no';
}

// members: [{ stateId, name, relation, atWar, playerVote, seats }]. Uzdrzan ili neodgovoren glas nije podrska.
// Glasovi se broje u poslanicima (REQ-SW-897); bez seats svaka clanica ima jedan poslanik.
function sumVote(ballots, vote) {
  return sumSeats(ballots.filter((ballot) => ballot.vote === vote));
}

function tallyJoinVotes(members = []) {
  const ballots = members.map((member) => ({ ...member, seats: seatsOf(member), vote: resolveMemberVote(member) }));
  const total = sumSeats(ballots);
  const needed = Math.ceil((total * 2) / 3);
  const yes = sumVote(ballots, 'yes');
  const open = sumVote(ballots, 'open');
  return {
    ballots, total, needed, yes, open,
    passed: yes >= needed,
    canPass: yes + open >= needed,
    allFriendly: total > 0 && ballots.every((ballot) => !ballot.atWar && (ballot.support ?? ballot.relation) >= MEMBER_GOOD_RELATION)
  };
}

function describeJoinVotes(tally) {
  const against = tally.ballots.filter((ballot) => ballot.vote !== 'yes').map((ballot) => ballot.name);
  const veto = describeVetoedBy(tally);
  const seats = tally.ballots.some((ballot) => seatsOf(ballot) > 1) ? ' poslanika' : '';
  return `glasanje članica ${tally.yes}/${tally.total} za, treba ${tally.needed}${seats}${against.length ? ` (bez podrške: ${against.join(', ')})` : ''}${veto ? `; ${veto}` : ''}`;
}

// Da li drzava druge nacije smije uci: zastita u ratu ili idealni uslovi; oboje uz odnos iznad praga za FOREIGN_MARGIN.
function allowsForeignNation({ relation, threshold, applicantAtWar = false, allFriendly = false }) {
  return relation >= threshold + FOREIGN_MARGIN && (applicantAtWar || allFriendly);
}

export {
  FOREIGN_MARGIN,
  JOIN_VOTE_KIND,
  MEMBER_GOOD_RELATION,
  allowsForeignNation,
  describeJoinVotes,
  resolveMemberVote,
  resolveUprisingSupport,
  tallyJoinVotes
};
