import UnBallot from './UnBallot';
import UnCloseVoteButton from './UnCloseVoteButton';
import UnResolutionSummary from './UnResolutionSummary';
import UnVoteProgress from './UnVoteProgress';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { listResolutionTags, resolveResolutionTypeLabel } from '../utils/unResolutionArchiveUi';
import { GameButton } from './ui';


// Glasanja o rezolucijama (REQ-SW-208): sazeta kartica sa trakom glasanja; detalji i listic na zahtev.
function UnResolutionVotesPanel({ resolutions, memberStates, majorityThreshold, isBusy, actions, onCompose }) {
  if (resolutions.length === 0) {
    return (
      <div className="un-empty-state">
        <strong>Nema otvorenih glasanja</strong>
        <p className="ui-muted">Kada članica predloži rezoluciju, glasanje se pojavljuje ovdje.</p>
        {onCompose ? <GameButton variant="primary" onClick={onCompose}>Pripremi novi predlog</GameButton> : null}
      </div>
    );
  }

  return (
    <div className="un-disclosure-list">
      {resolutions.map((resolution) => (
        <details key={resolution.id} className="un-disclosure-card">
          <summary>
            <span className="un-disclosure-title">
              <span className="un-archive-card-tags">
                <span className="un-status pending">Na glasanju</span>
                {listResolutionTags(resolution).map((tag) => (
                  <span key={tag} className="un-tag">{resolveResolutionTypeLabel(tag)}</span>
                ))}
              </span>
              <strong>#{resolution.resolutionNumber} · {resolution.title}</strong>
              <small>
                Predlagač {resolution.proposerStateName} · {formatUnInGameDate(resolution.createdYear, resolution.createdMonth)}
              </small>
            </span>
            <span className="un-disclosure-meta">
              <UnVoteProgress compact yesVotes={resolution.yesVotes} noVotes={resolution.noVotes}
                memberCount={memberStates.length} majorityThreshold={majorityThreshold}
                votes={resolution.votes} />
              <small>ZA {resolution.yesVotes} · PROTIV {resolution.noVotes} · prag {majorityThreshold}</small>
            </span>
          </summary>

          <div className="un-disclosure-body un-vote-detail">
            <div className="un-vote-detail-summary">
              <h4 className="un-section-title">Sadržaj predloga</h4>
              <UnResolutionSummary resolution={resolution} />
            </div>
            <div className="un-vote-detail-ballot">
              <h4 className="un-section-title">Glasanje</h4>
              <UnVoteProgress yesVotes={resolution.yesVotes} noVotes={resolution.noVotes}
                memberCount={memberStates.length} majorityThreshold={majorityThreshold}
                votes={resolution.votes} />
              <UnBallot members={memberStates} votes={resolution.votes} isBusy={isBusy}
                onVote={(voterStateId, vote) => actions.voteResolution(resolution.id, voterStateId, vote)} />
              <div className="un-card-actions">
                <UnCloseVoteButton isBusy={isBusy} onClose={() => actions.closeResolutionVote(resolution.id)} />
              </div>
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}

export default UnResolutionVotesPanel;
