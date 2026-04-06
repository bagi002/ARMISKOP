import { useMemo, useState } from 'react';
import {
  formatUnEntityOptionLabel,
  formatUnInGameDate,
  resolveUnEntityTypeLabel,
  resolveUnMembershipStatusLabel
} from '../utils/simulationUnUi';

function resolveVoteProgressPercent(yesVotes, requiredMajorityVotes) {
  if (requiredMajorityVotes <= 0) {
    return 0;
  }

  const percentage = Math.round((Number(yesVotes ?? 0) / requiredMajorityVotes) * 100);
  return Math.max(0, Math.min(100, percentage));
}

function UnMembershipPanel({
  unOrganization,
  membershipError,
  membershipMessage,
  isSubmittingMembershipAction,
  requiredMajorityVotes,
  onCreateMembershipRequest,
  onVoteMembershipRequest
}) {
  const [candidateStateId, setCandidateStateId] = useState('');
  const [voterByRequestId, setVoterByRequestId] = useState({});
  const memberStates = unOrganization?.memberStates ?? [];
  const nonMemberStates = useMemo(
    () => [...(unOrganization?.nonMemberStates ?? [])].sort((leftOption, rightOption) => leftOption.stateName.localeCompare(rightOption.stateName)),
    [unOrganization]
  );
  const pendingRequests = useMemo(
    () => (unOrganization?.membershipRequests ?? []).filter((request) => request.status === 'pending'),
    [unOrganization]
  );
  const decidedRequests = useMemo(
    () => (unOrganization?.membershipRequests ?? []).filter((request) => request.status !== 'pending').slice(0, 6),
    [unOrganization]
  );

  const resolveEntityLabel = (stateOption) => formatUnEntityOptionLabel(stateOption) || stateOption.stateName;

  const handleCreateRequest = async () => {
    if (!candidateStateId) {
      return;
    }

    const isSuccess = await onCreateMembershipRequest(Number(candidateStateId));

    if (isSuccess) {
      setCandidateStateId('');
    }
  };

  return (
    <section className="unv2-board-panel">
      <header className="unv2-section-head">
        <h3>Prijem novih clanica</h3>
        <p className="muted-text">Novi kandidat ulazi u glasacku proceduru odmah po podnosenju zahteva.</p>
      </header>

      {membershipError ? <p className="form-message error">{membershipError}</p> : null}
      {membershipMessage ? <p className="form-message success">{membershipMessage}</p> : null}

      <div className="unv2-action-row">
        <label>
          Kandidat
          <select value={candidateStateId} onChange={(event) => setCandidateStateId(event.target.value)}>
            <option value="">Izaberi drzavu ili konfederaciju</option>
            {nonMemberStates.map((stateOption) => (
              <option key={stateOption.stateId} value={stateOption.stateId}>
                {resolveEntityLabel(stateOption)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="button primary" disabled={!candidateStateId || isSubmittingMembershipAction} onClick={handleCreateRequest}>
          Pokreni prijem
        </button>
      </div>

      <section className="unv2-data-block">
        <h4>Aktivna glasanja</h4>
        {pendingRequests.length > 0 ? (
          <div className="unv2-card-list">
            {pendingRequests.map((request) => {
              const yesVotes = Number(request.yesVotes ?? 0);
              const selectedVoterStateId = voterByRequestId[request.id] ?? '';

              return (
                <article key={request.id} className="unv2-card">
                  <div className="unv2-card-head">
                    <strong>{request.stateName}</strong>
                    <span className={`un-type-badge ${request.stateIsConfederation ? 'confederation' : 'state'}`}>
                      {resolveUnEntityTypeLabel(request.stateIsConfederation)}
                    </span>
                  </div>

                  <p className="muted-text">
                    Podneto: {formatUnInGameDate(request.requestedYear, request.requestedMonth)} | Za: {request.yesVotes} | Protiv: {request.noVotes}
                  </p>

                  <div className="un-progress-track">
                    <span className="un-progress-fill" style={{ width: `${resolveVoteProgressPercent(yesVotes, requiredMajorityVotes)}%` }} />
                  </div>

                  <div className="unv2-vote-row">
                    <select
                      value={selectedVoterStateId}
                      onChange={(event) =>
                        setVoterByRequestId((previous) => ({
                          ...previous,
                          [request.id]: event.target.value
                        }))
                      }
                    >
                      <option value="">Glasaj kao...</option>
                      {memberStates.map((memberOption) => (
                        <option key={memberOption.stateId} value={memberOption.stateId}>
                          {resolveEntityLabel(memberOption)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="button secondary"
                      disabled={!selectedVoterStateId || isSubmittingMembershipAction}
                      onClick={() => onVoteMembershipRequest(request.id, Number(selectedVoterStateId), 'yes')}
                    >
                      ZA
                    </button>
                    <button
                      type="button"
                      className="button ghost"
                      disabled={!selectedVoterStateId || isSubmittingMembershipAction}
                      onClick={() => onVoteMembershipRequest(request.id, Number(selectedVoterStateId), 'no')}
                    >
                      PROTIV
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="muted-text">Nema aktivnih zahteva za prijem.</p>
        )}
      </section>

      <section className="unv2-data-block">
        <h4>Nedavne odluke</h4>
        {decidedRequests.length > 0 ? (
          <div className="unv2-compact-list">
            {decidedRequests.map((request) => (
              <article key={request.id} className="unv2-compact-item">
                <strong>{request.stateName}</strong>
                <span className={`un-status-badge ${request.status}`}>{resolveUnMembershipStatusLabel(request.status)}</span>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">Nema zavrsenih odluka.</p>
        )}
      </section>
    </section>
  );
}

export default UnMembershipPanel;
