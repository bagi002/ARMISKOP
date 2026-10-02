import UnBallot from './UnBallot';
import UnResolutionSummary from './UnResolutionSummary';
import UnVoteProgress from './UnVoteProgress';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { listResolutionTags, resolveResolutionTypeLabel } from '../utils/unResolutionArchiveUi';

function UnResolutionVotesPanel({ resolutions, memberStates, majorityThreshold, isBusy, actions }) {
  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>Glasanja u toku</h3>
        <p className="muted-text">Otvori samo rezoluciju koju zelis pregledati ili o kojoj zelis glasati.</p>
      </header>

      {resolutions.length > 0 ? (
        <div className="un-disclosure-list">
          {resolutions.map((resolution) => (
            <details key={resolution.id} className="un-disclosure-card">
              <summary>
                <span className="un-disclosure-title">
                  <span className="un-archive-card-tags">
                    {listResolutionTags(resolution).map((tag) => (
                      <span key={tag} className="un-tag">{resolveResolutionTypeLabel(tag)}</span>
                    ))}
                  </span>
                  <strong>
                    #{resolution.resolutionNumber} · {resolution.title}
                  </strong>
                  <small>
                    Predlagac: {resolution.proposerStateName} ·{' '}
                    {formatUnInGameDate(resolution.createdYear, resolution.createdMonth)}
                  </small>
                </span>
                <span className="un-disclosure-meta">
                  <span className="un-status pending">Na glasanju</span>
                  <small>
                    ZA {resolution.yesVotes} · PROTIV {resolution.noVotes}
                  </small>
                </span>
              </summary>

              <div className="un-disclosure-body">
                <UnResolutionSummary resolution={resolution} />

                <UnVoteProgress
                  yesVotes={resolution.yesVotes}
                  noVotes={resolution.noVotes}
                  memberCount={memberStates.length}
                  majorityThreshold={majorityThreshold}
                />

                <UnBallot
                  members={memberStates}
                  votes={resolution.votes}
                  isBusy={isBusy}
                  onVote={(voterStateId, vote) => actions.voteResolution(resolution.id, voterStateId, vote)}
                />

                <div className="un-card-actions">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={isBusy}
                    onClick={() => actions.closeResolutionVote(resolution.id)}
                  >
                    Zatvori glasanje
                  </button>
                </div>
              </div>
            </details>
          ))}
        </div>
      ) : (
        <div className="un-empty-state">
          <strong>Nema otvorenih glasanja</strong>
          <p className="muted-text">Novi predlog mozes pripremiti u odjeljku "Novi predlog".</p>
        </div>
      )}
    </section>
  );
}

export default UnResolutionVotesPanel;
