import UnResolutionSummary from './UnResolutionSummary';
import {
  formatUnInGameDate,
  resolveUnResolutionStatusLabel,
  resolveUnResolutionStatusTone
} from '../utils/simulationUnUi';
import { listResolutionTags, resolveArchiveGroup, resolveResolutionTypeLabel } from '../utils/unResolutionArchiveUi';
import { formatVoteTooltip } from '../utils/unVoteTooltipUi';

function resolveDecisionDate(resolution) {
  if (resolution.isRevoked) {
    const label = resolution.revokedByResolutionKind === 'amendment' ? 'Izmijenjena' : 'Van snage od';
    return `${label}: ${formatUnInGameDate(resolution.revokedYear, resolution.revokedMonth)}`;
  }

  return `Odlučeno: ${formatUnInGameDate(resolution.decidedYear, resolution.decidedMonth)}`;
}

function resolveLinkLabel(resolution) {
  if (resolution.revokedByResolutionNumber) {
    const verb = resolution.revokedByResolutionKind === 'amendment' ? 'izmijenjena rezolucijom' : 'ukinuta rezolucijom';
    return `${verb} #${resolution.revokedByResolutionNumber}`;
  }
  const targets = (resolution.supersedes ?? []).map((target) => `#${target.resolutionNumber}`).join(', ');
  if (!targets) return null;
  return `${resolution.resolutionKind === 'repeal' ? 'ukida' : 'mijenja'} ${targets}`;
}

function UnResolutionArchiveCard({ resolution }) {
  const tone = resolveUnResolutionStatusTone(resolution);
  const totalVotes = resolution.yesVotes + resolution.noVotes;
  const yesShare = totalVotes > 0 ? Math.round((resolution.yesVotes / totalVotes) * 100) : 0;
  const linkLabel = resolveLinkLabel(resolution);

  return (
    <details className={`un-disclosure-card un-archive-card is-${tone} group-${resolveArchiveGroup(resolution)}`}>
      <summary>
        <span className="un-disclosure-title">
          <span className="un-archive-card-tags">
            <span className="un-archive-number">#{resolution.resolutionNumber}</span>
            {listResolutionTags(resolution).map((tag) => (
              <span key={tag} className="un-tag">{resolveResolutionTypeLabel(tag)}</span>
            ))}
            {linkLabel ? <span className="un-archive-link">{linkLabel}</span> : null}
          </span>
          <strong>{resolution.title}</strong>
          <small>
            {resolveDecisionDate(resolution)} · Predlagač: {resolution.proposerStateName}
          </small>
        </span>
        <span className="un-disclosure-meta">
          <span className={`un-status ${tone}`}>{resolveUnResolutionStatusLabel(resolution)}</span>
          <span
            className="un-archive-votes"
            title={formatVoteTooltip(resolution.votes, {
              yesVotes: resolution.yesVotes,
              noVotes: resolution.noVotes
            })}
          >
            {totalVotes > 0 ? (
              <span className="un-archive-votes-track">
                <span className="un-archive-votes-fill" style={{ width: `${yesShare}%` }} />
              </span>
            ) : null}
            <small>
              ZA {resolution.yesVotes} · PROTIV {resolution.noVotes}
            </small>
          </span>
        </span>
      </summary>

      <div className="un-disclosure-body">
        <UnResolutionSummary resolution={resolution} />
      </div>
    </details>
  );
}

export default UnResolutionArchiveCard;
