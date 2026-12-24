import { useState } from 'react';
import UnAvatar from './UnAvatar';
import UnBallot from './UnBallot';
import UnCloseVoteButton from './UnCloseVoteButton';
import { useMultiplayer } from '../context/MultiplayerContext';
import UnEntityBadge from './UnEntityBadge';
import UnVoteProgress from './UnVoteProgress';
import { formatUnEntityOptionLabel, formatUnInGameDate } from '../utils/simulationUnUi';
import { GameButton } from './ui';


// Prijem clanica (REQ-SW-208): levo podnosenje zahteva sa pravilom prijema, desno otvorena glasanja.
function UnAdmissionPanel({
  candidates, memberStates, pendingRequests, majorityThreshold, isBusy,
  onRequestMembership, onVoteMembership, onCloseMembershipVote
}) {
  const [candidateStateId, setCandidateStateId] = useState('');
  const { ownsState } = useMultiplayer();
  const ownCandidates = candidates.filter((candidate) => ownsState(candidate.stateId));
  const isAutomaticAdmission = memberStates.length <= 2;

  const handleRequestMembership = async () => {
    const isSuccess = await onRequestMembership(Number(candidateStateId));
    if (isSuccess) setCandidateStateId('');
  };

  return (
    <div className="un-split">
      <aside className="un-card un-admission-request">
        <h3>Novi zahtjev za prijem</h3>
        <p className={`un-rule-note${isAutomaticAdmission ? ' is-auto' : ''}`}>
          {isAutomaticAdmission
            ? 'UN ima manje od tri članice: zahtjev se usvaja odmah, bez glasanja.'
            : `Zahtjev ide na glasanje; za prijem je potrebno najmanje ${majorityThreshold} glasova ZA.`}
        </p>
        <label>
          Kandidat
          <select value={candidateStateId} onChange={(event) => setCandidateStateId(event.target.value)}>
            <option value="">Izaberi državu ili konfederaciju</option>
            {ownCandidates.map((candidate) => (
              <option key={candidate.stateId} value={candidate.stateId}>{formatUnEntityOptionLabel(candidate)}</option>
            ))}
          </select>
        </label>
        <GameButton variant="primary" disabled={!candidateStateId || isBusy} onClick={handleRequestMembership}>
          Podnesi zahtjev
        </GameButton>
        <small className="ui-muted">{candidates.length} kandidata van UN-a</small>
      </aside>

      <section className="un-split-main">
        <h3 className="un-section-title">Otvorena glasanja o prijemu <span>{pendingRequests.length}</span></h3>
        {pendingRequests.length > 0 ? pendingRequests.map((request) => (
          <article key={request.id} className="un-card un-vote-card">
            <header className="un-vote-card-head">
              <UnAvatar name={request.stateName} tone="candidate" />
              <div className="un-member-card-title">
                <strong>{request.stateName}</strong>
                <span>
                  <UnEntityBadge isConfederation={request.stateIsConfederation} />
                  <small>zahtjev od {formatUnInGameDate(request.requestedYear, request.requestedMonth)}</small>
                </span>
              </div>
              <UnCloseVoteButton isBusy={isBusy} onClose={() => onCloseMembershipVote(request.id)} />
            </header>
            <UnVoteProgress yesVotes={request.yesVotes} noVotes={request.noVotes}
              memberCount={memberStates.length} majorityThreshold={majorityThreshold} />
            <UnBallot members={memberStates} votes={request.votes} excludedStateId={request.stateId} isBusy={isBusy}
              onVote={(voterStateId, vote) => onVoteMembership(request.id, voterStateId, vote)} />
          </article>
        )) : (
          <div className="un-empty-state">
            <strong>Nema otvorenih glasanja</strong>
            <p className="ui-muted">Kada država podnese zahtjev, glasački listic se pojavljuje ovdje.</p>
          </div>
        )}
      </section>
    </div>
  );
}

export default UnAdmissionPanel;
