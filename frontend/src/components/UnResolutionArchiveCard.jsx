import UnResolutionSummary from './UnResolutionSummary';
import {
  formatUnInGameDate,
  resolveUnResolutionStatusLabel,
  resolveUnResolutionStatusTone
} from '../utils/simulationUnUi';
import { resolveArchiveGroup, resolveResolutionTypeLabel } from '../utils/unResolutionArchiveUi';

function resolveDecisionDate(resolution) {
  if (resolution.isRevoked) {
    const label = resolution.revokedByResolutionType === 'replacement' ? 'Zamenjena' : 'Van snage od';
    return `${label}: ${formatUnInGameDate(resolution.revokedYear, resolution.revokedMonth)}`;
  }

  return `Odluceno: ${formatUnInGameDate(resolution.decidedYear, resolution.decidedMonth)}`;
}

function resolveLinkLabel(resolution) {
  if (resolution.revokedByResolutionNumber) {
    const verb = resolution.revokedByResolutionType === 'replacement' ? 'zamenjena rezolucijom' : 'ukinuta rezolucijom';
    return `${verb} #${resolution.revokedByResolutionNumber}`;
  }
  if (resolution.replacesResolutionNumber) {
    return `menja #${resolution.replacesResolutionNumber}`;
  }
  if (resolution.repealsResolutionNumber) {
    return `ukida #${resolution.repealsResolutionNumber}`;
  }
  return null;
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
            <span className="un-tag">{resolveResolutionTypeLabel(resolution.resolutionType)}</span>
            {linkLabel ? <span className="un-archive-link">{linkLabel}</span> : null}
          </span>
          <strong>{resolution.title}</strong>
          <small>
            {resolveDecisionDate(resolution)} · Predlagac: {resolution.proposerStateName}
          </small>
        </span>
        <span className="un-disclosure-meta">
          <span className={`un-status ${tone}`}>{resolveUnResolutionStatusLabel(resolution)}</span>
          <span className="un-archive-votes" title={`ZA ${resolution.yesVotes} · PROTIV ${resolution.noVotes}`}>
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
