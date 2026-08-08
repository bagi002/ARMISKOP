import UnEntityBadge from './UnEntityBadge';

const ballotChoices = [
  { value: 'yes', label: 'ZA' },
  { value: 'no', label: 'PROTIV' },
  { value: 'none', label: 'BEZ GLASA' }
];

function buildVoteByStateId(votes) {
  return new Map((votes ?? []).map((vote) => [Number(vote.voterStateId), vote.vote]));
}

// Glasacki listic skupstine: svaka clanica glasa jednim klikom, a glas se moze
// promeniti ili povuci dok je glasanje otvoreno (REQ-SW-040).
function UnBallot({ members, votes, excludedStateId = null, isBusy, onVote }) {
  const voteByStateId = buildVoteByStateId(votes);
  const eligibleMembers = (members ?? []).filter((member) => Number(member.stateId) !== Number(excludedStateId));

  if (eligibleMembers.length === 0) {
    return <p className="muted-text">Nema clanica koje mogu glasati o ovoj odluci.</p>;
  }

  return (
    <ul className="un-ballot">
      {eligibleMembers.map((member) => {
        const currentVote = voteByStateId.get(Number(member.stateId)) ?? 'none';

        return (
          <li key={member.stateId} className={`un-ballot-row vote-${currentVote}`}>
            <div className="un-ballot-member">
              <strong>{member.stateName}</strong>
              <UnEntityBadge isConfederation={member.isConfederation} />
            </div>

            <div className="un-ballot-choices" role="group" aria-label={`Glas clanice ${member.stateName}`}>
              {ballotChoices.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  className={`un-choice ${choice.value}${currentVote === choice.value ? ' is-selected' : ''}`}
                  disabled={isBusy || currentVote === choice.value}
                  onClick={() => onVote(member.stateId, choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default UnBallot;
