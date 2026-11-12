import UnAvatar from './UnAvatar';
import { useMultiplayer } from '../context/MultiplayerContext';

const ballotChoices = [
  { value: 'yes', label: 'ZA' },
  { value: 'no', label: 'PROTIV' },
  { value: 'none', label: '—', title: 'Bez glasa' }
];

function buildVoteByStateId(votes) {
  return new Map((votes ?? []).map((vote) => [Number(vote.voterStateId), vote.vote]));
}

// Glasacki listic skupstine kao mreza plocica: svaka clanica glasa jednim klikom, a glas se moze
// promeniti ili povuci dok je glasanje otvoreno (REQ-SW-040, REQ-SW-208).
function UnBallot({ members, votes, excludedStateId = null, isBusy, onVote }) {
  const voteByStateId = buildVoteByStateId(votes);
  const { ownsState } = useMultiplayer();
  const eligibleMembers = (members ?? []).filter((member) => Number(member.stateId) !== Number(excludedStateId));

  if (eligibleMembers.length === 0) {
    return <p className="muted-text">Nema clanica koje mogu glasati o ovoj odluci.</p>;
  }

  return (
    <ul className="un-ballot">
      {eligibleMembers.map((member) => {
        const currentVote = voteByStateId.get(Number(member.stateId)) ?? 'none';

        return (
          <li key={member.stateId} className={`un-ballot-tile vote-${currentVote}`}>
            <span className="un-ballot-member">
              <UnAvatar name={member.stateName} size="sm" />
              <strong title={member.stateName}>{member.stateName}</strong>
            </span>
            <span className="un-segmented" role="group" aria-label={`Glas clanice ${member.stateName}`}>
              {ballotChoices.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  title={choice.title ?? choice.label}
                  aria-pressed={currentVote === choice.value}
                  className={`un-segment ${choice.value}${currentVote === choice.value ? ' is-selected' : ''}`}
                  disabled={isBusy || currentVote === choice.value || !ownsState(member.stateId)}
                  onClick={() => onVote(member.stateId, choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default UnBallot;
