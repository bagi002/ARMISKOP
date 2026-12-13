// Glasanje clanica o prijemu nove clanice konfederacije (REQ-SW-733): ciste funkcije.
// Prijem je rijedak: trazi 2/3 svih clanica, a drzava druge nacije u miru ulazi samo u idealnim uslovima,
// kada je svaka clanica sa njom u dobrim odnosima i odnos sa konfederacijom je bar FOREIGN_MARGIN iznad praga.
const JOIN_VOTE_KIND = 'confederation_join_vote';
const MEMBER_GOOD_RELATION = 50;
const FOREIGN_MARGIN = 20;

// Glas igraca (yes / no / open) ima prednost; AI clanica je za samo uz dobar odnos i bez medjusobnog rata.
function resolveMemberVote({ relation, atWar = false, playerVote = null }) {
  if (playerVote) return playerVote;
  return !atWar && relation >= MEMBER_GOOD_RELATION ? 'yes' : 'no';
}

// members: [{ stateId, name, relation, atWar, playerVote }]. Uzdrzan ili neodgovoren glas nije podrska.
function tallyJoinVotes(members = []) {
  const ballots = members.map((member) => ({ ...member, vote: resolveMemberVote(member) }));
  const count = (vote) => ballots.filter((ballot) => ballot.vote === vote).length;
  const total = ballots.length;
  const needed = Math.ceil((total * 2) / 3);
  const yes = count('yes');
  const open = count('open');
  return {
    ballots, total, needed, yes, open,
    passed: yes >= needed,
    canPass: yes + open >= needed,
    allFriendly: total > 0 && ballots.every((ballot) => !ballot.atWar && ballot.relation >= MEMBER_GOOD_RELATION)
  };
}

function describeJoinVotes(tally) {
  const against = tally.ballots.filter((ballot) => ballot.vote !== 'yes').map((ballot) => ballot.name);
  return `glasanje clanica ${tally.yes}/${tally.total} za, treba ${tally.needed}${against.length ? ` (bez podrske: ${against.join(', ')})` : ''}`;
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
  tallyJoinVotes
};
