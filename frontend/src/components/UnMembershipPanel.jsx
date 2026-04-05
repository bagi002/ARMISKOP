import { useMemo, useState } from 'react';
import { formatUnEntityOptionLabel, formatUnInGameDate, resolveUnEntityTypeLabel } from '../utils/simulationUnUi';

function UnMembershipPanel({
  unOrganization,
  membershipMessage,
  membershipError,
  isSubmittingMembershipAction,
  onCreateMembershipRequest,
  onVoteMembershipRequest
}) {
  const [candidateStateId, setCandidateStateId] = useState('');
  const [voterByRequestId, setVoterByRequestId] = useState({});
  const memberStates = unOrganization?.memberStates ?? [];
  const nonMemberStates = unOrganization?.nonMemberStates ?? [];
  const pendingRequests = useMemo(
    () => (unOrganization?.membershipRequests ?? []).filter((request) => request.status === 'pending'),
    [unOrganization]
  );
  const decidedRequests = useMemo(
    () => (unOrganization?.membershipRequests ?? []).filter((request) => request.status !== 'pending').slice(0, 6),
    [unOrganization]
  );
  const activeMembersPreview = useMemo(() => memberStates.slice(0, 16), [memberStates]);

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
    <section className="panel-card un-membership-card">
      <div className="un-panel-header">
        <h2>Clanstvo Ujedinjenih Nacija</h2>
        <p className="muted-text">Prijem novih clanica i glasanje 50% + 1 glas svih aktivnih clanica.</p>
      </div>

      {membershipError ? <p className="form-message error">{membershipError}</p> : null}
      {membershipMessage ? <p className="form-message success">{membershipMessage}</p> : null}

      <section className="un-card-section">
        <h3>Aktivne clanice</h3>
        {memberStates.length > 0 ? (
          <div className="un-chip-list">
            {activeMembersPreview.map((member) => (
              <span key={member.stateId} className="un-chip">
                <span>{member.stateName}</span>
                <span className={`un-type-badge ${member.isConfederation ? 'confederation' : 'state'}`}>
                  {resolveUnEntityTypeLabel(member.isConfederation)}
                </span>
              </span>
            ))}
          </div>
        ) : (
          <p className="muted-text">UN jos nema aktivnih clanica.</p>
        )}
      </section>

      <div className="un-inline-form">
        <label>
          Kandidat za UN
          <select value={candidateStateId} onChange={(event) => setCandidateStateId(event.target.value)}>
            <option value="">Izaberi drzavu ili konfederaciju</option>
            {nonMemberStates.map((stateOption) => (
              <option key={stateOption.stateId} value={stateOption.stateId}>
                {resolveEntityLabel(stateOption)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="button primary" onClick={handleCreateRequest} disabled={isSubmittingMembershipAction}>
          Podnesi zahtev
        </button>
      </div>

      <section className="un-request-list">
        <h3>Aktivni zahtevi</h3>
        {pendingRequests.length > 0 ? (
          pendingRequests.map((request) => (
            <article key={request.id} className="un-request-item">
              <div className="un-request-main">
                <div className="un-request-title">
                  <strong>{request.stateName}</strong>
                  <span className={`un-type-badge ${request.stateIsConfederation ? 'confederation' : 'state'}`}>
                    {resolveUnEntityTypeLabel(request.stateIsConfederation)}
                  </span>
                </div>
                <span className="muted-text">
                  Trazenje: {formatUnInGameDate(request.requestedYear, request.requestedMonth)} | Za: {request.yesVotes} | Protiv:{' '}
                  {request.noVotes}
                </span>
              </div>
              <div className="un-request-actions">
                <select
                  value={voterByRequestId[request.id] ?? ''}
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
                  disabled={isSubmittingMembershipAction || !voterByRequestId[request.id]}
                  onClick={() => onVoteMembershipRequest(request.id, Number(voterByRequestId[request.id]), 'yes')}
                >
                  Glas ZA
                </button>
                <button
                  type="button"
                  className="button ghost"
                  disabled={isSubmittingMembershipAction || !voterByRequestId[request.id]}
                  onClick={() => onVoteMembershipRequest(request.id, Number(voterByRequestId[request.id]), 'no')}
                >
                  Glas PROTIV
                </button>
              </div>
            </article>
          ))
        ) : (
          <p className="muted-text">Nema aktivnih zahteva za prijem.</p>
        )}
      </section>

      <section className="un-request-list">
        <h3>Nedavne odluke</h3>
        {decidedRequests.length > 0 ? (
          decidedRequests.map((request) => (
            <article key={request.id} className="un-request-item decided">
              <div className="un-request-main">
                <div className="un-request-title">
                  <strong>{request.stateName}</strong>
                  <span className={`un-type-badge ${request.stateIsConfederation ? 'confederation' : 'state'}`}>
                    {resolveUnEntityTypeLabel(request.stateIsConfederation)}
                  </span>
                </div>
                <span className={`un-status-badge ${request.status}`}>{request.status === 'approved' ? 'Usvojeno' : 'Odbijeno'}</span>
              </div>
              <span className="muted-text">Razreseno: {formatUnInGameDate(request.resolvedYear, request.resolvedMonth)}</span>
            </article>
          ))
        ) : (
          <p className="muted-text">Nema zavrsenih zahteva.</p>
        )}
      </section>
    </section>
  );
}

export default UnMembershipPanel;
