import { useMemo, useState } from 'react';
import {
  formatUnEntityOptionLabel,
  formatUnInGameDate,
  resolveUnResolutionStatusLabel
} from '../utils/simulationUnUi';

function resolveVoteProgressPercent(yesVotes, requiredMajorityVotes) {
  if (requiredMajorityVotes <= 0) {
    return 0;
  }

  const percentage = Math.round((Number(yesVotes ?? 0) / requiredMajorityVotes) * 100);
  return Math.max(0, Math.min(100, percentage));
}

function UnResolutionsPanel({
  resolutions,
  memberStates,
  requiredMajorityVotes,
  isSubmittingResolutionAction,
  resolutionError,
  resolutionMessage,
  onVoteResolution
}) {
  const [voterByResolutionId, setVoterByResolutionId] = useState({});
  const pendingResolutions = useMemo(
    () => (resolutions ?? []).filter((resolution) => resolution.status === 'pending'),
    [resolutions]
  );
  const decidedResolutions = useMemo(
    () => (resolutions ?? []).filter((resolution) => resolution.status !== 'pending').slice(0, 10),
    [resolutions]
  );
  const resolveEntityLabel = (stateOption) => formatUnEntityOptionLabel(stateOption) || stateOption.stateName;

  return (
    <section className="unv2-board-panel">
      <header className="unv2-section-head">
        <h3>Glasanje i istorija rezolucija</h3>
      </header>

      {resolutionError ? <p className="form-message error">{resolutionError}</p> : null}
      {resolutionMessage ? <p className="form-message success">{resolutionMessage}</p> : null}

      <section className="unv2-data-block">
        <h4>Aktivna glasanja</h4>
        {pendingResolutions.length > 0 ? (
          <div className="unv2-card-list">
            {pendingResolutions.map((resolution) => {
              const selectedVoterStateId = voterByResolutionId[resolution.id] ?? '';
              const progressWidth = `${resolveVoteProgressPercent(resolution.yesVotes, requiredMajorityVotes)}%`;

              return (
                <article key={resolution.id} className="unv2-card">
                  <div className="unv2-card-head">
                    <strong>
                      #{resolution.resolutionNumber} · {resolution.title}
                    </strong>
                    <span className="un-status-badge pending">Na glasanju</span>
                  </div>
                  <p>{resolution.description}</p>
                  <p className="muted-text">
                    Za: {resolution.yesVotes} | Protiv: {resolution.noVotes}
                  </p>
                  <div className="un-progress-track">
                    <span className="un-progress-fill" style={{ width: progressWidth }} />
                  </div>
                  <div className="unv2-vote-row">
                    <select
                      value={selectedVoterStateId}
                      onChange={(event) =>
                        setVoterByResolutionId((previous) => ({
                          ...previous,
                          [resolution.id]: event.target.value
                        }))
                      }
                    >
                      <option value="">Glasaj kao...</option>
                      {memberStates.map((memberState) => (
                        <option key={memberState.stateId} value={memberState.stateId}>
                          {resolveEntityLabel(memberState)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="button secondary"
                      disabled={!selectedVoterStateId || isSubmittingResolutionAction}
                      onClick={() => onVoteResolution(resolution.id, Number(selectedVoterStateId), 'yes')}
                    >
                      ZA
                    </button>
                    <button
                      type="button"
                      className="button ghost"
                      disabled={!selectedVoterStateId || isSubmittingResolutionAction}
                      onClick={() => onVoteResolution(resolution.id, Number(selectedVoterStateId), 'no')}
                    >
                      PROTIV
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="muted-text">Nema aktivnih rezolucija na glasanju.</p>
        )}
      </section>

      <section className="unv2-data-block">
        <h4>Zavrsene rezolucije</h4>
        {decidedResolutions.length > 0 ? (
          <div className="unv2-compact-list">
            {decidedResolutions.map((resolution) => (
              <article key={resolution.id} className="unv2-compact-item">
                <div>
                  <strong>
                    #{resolution.resolutionNumber} · {resolution.title}
                  </strong>
                  <p className="muted-text">Razresena: {formatUnInGameDate(resolution.decidedYear, resolution.decidedMonth)}</p>
                </div>
                <span className={`un-status-badge ${resolution.status}`}>{resolveUnResolutionStatusLabel(resolution.status)}</span>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">Nema zavrsenih rezolucija.</p>
        )}
      </section>
    </section>
  );
}

export default UnResolutionsPanel;
