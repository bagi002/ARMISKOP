import { useState } from 'react';
import UnBallot from './UnBallot';
import UnEntityBadge from './UnEntityBadge';
import UnVoteProgress from './UnVoteProgress';
import { formatUnEntityOptionLabel, formatUnInGameDate } from '../utils/simulationUnUi';

function UnAdmissionPanel({
  candidates,
  memberStates,
  pendingRequests,
  majorityThreshold,
  isBusy,
  onRequestMembership,
  onVoteMembership,
  onCloseMembershipVote
}) {
  const [candidateStateId, setCandidateStateId] = useState('');
  const isAutomaticAdmission = memberStates.length <= 2;

  const handleRequestMembership = async () => {
    const isSuccess = await onRequestMembership(Number(candidateStateId));

    if (isSuccess) {
      setCandidateStateId('');
    }
  };

  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>Prijem novih clanica</h3>
        <p className="muted-text">
          {isAutomaticAdmission
            ? 'Dok UN ima manje od tri clanice, prijem se usvaja automatski.'
            : `Za prijem je potrebno najmanje ${majorityThreshold} glasova ZA.`}
        </p>
      </header>

      <div className="un-inline-form">
        <label>
          Kandidat
          <select value={candidateStateId} onChange={(event) => setCandidateStateId(event.target.value)}>
            <option value="">Izaberi drzavu ili konfederaciju</option>
            {candidates.map((candidate) => (
              <option key={candidate.stateId} value={candidate.stateId}>
                {formatUnEntityOptionLabel(candidate)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button primary"
          disabled={!candidateStateId || isBusy}
          onClick={handleRequestMembership}
        >
          Podnesi zahtev
        </button>
      </div>

      {pendingRequests.length > 0 ? (
        <div className="un-vote-list">
          {pendingRequests.map((request) => (
            <article key={request.id} className="un-vote-card">
              <header className="un-vote-card-head">
                <div className="un-cell-title">
                  <strong>{request.stateName}</strong>
                  <UnEntityBadge isConfederation={request.stateIsConfederation} />
                </div>
                <span className="muted-text">
                  Zahtev podnet: {formatUnInGameDate(request.requestedYear, request.requestedMonth)}
                </span>
              </header>

              <UnVoteProgress
                yesVotes={request.yesVotes}
                noVotes={request.noVotes}
                memberCount={memberStates.length}
                majorityThreshold={majorityThreshold}
              />

              <UnBallot
                members={memberStates}
                votes={request.votes}
                excludedStateId={request.stateId}
                isBusy={isBusy}
                onVote={(voterStateId, vote) => onVoteMembership(request.id, voterStateId, vote)}
              />

              <div className="un-card-actions">
                <button type="button" className="button secondary" disabled={isBusy} onClick={() => onCloseMembershipVote(request.id)}>
                  Zatvori glasanje
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="muted-text">Nema otvorenih glasanja o prijemu.</p>
      )}
    </section>
  );
}

export default UnAdmissionPanel;
