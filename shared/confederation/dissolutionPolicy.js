import { normalizeMemberStance } from './memberStancePolicy.js';
import { seatsOf, sumSeats } from './memberSeatsPolicy.js';

const DISSOLUTION_MIN_MEMBERS = 2;
const DISSOLUTION_VETO_MIN_MEMBERS = 3;

function tallyDissolutionVotes(members, votes) {
  const total = sumSeats(members);
  const seatsFor = (vote) => sumSeats(members.filter(({ stateId }) => (votes[stateId] ?? 'open') === vote));
  const yes = seatsFor('yes');
  const open = seatsFor('open');
  return { total, yes, no: total - yes - open, open, needed: Math.floor(total / 2) + 1 };
}

function resolveAiDissolutionVote(member, terms, members) {
  const { stance } = normalizeMemberStance(member);
  const share = terms.treasury.find((entry) => entry.memberId === member.stateId)?.percent ?? 0;
  const fairShare = 100 * seatsOf(member) / sumSeats(members);
  const score = stance.independenceDesire - 50 - stance.powerBias * 0.6 - (member.relation ?? 0) * 0.3
    + (share - fairShare) * 0.4 + (terms.successorId === member.stateId ? 12 : 0);
  return score > 0 ? 'yes' : 'no';
}

export {
  DISSOLUTION_MIN_MEMBERS, DISSOLUTION_VETO_MIN_MEMBERS, resolveAiDissolutionVote, tallyDissolutionVotes
};
