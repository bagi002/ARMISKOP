import { formatUnInGameDate, resolveUnResolutionStatusLabel } from '../../utils/simulationUnUi';
import { unResolutionSection } from '../../utils/unDeskUi';
import { Chip, GameButton } from '../ui';

const RECENT = 6;
const decidedAt = (resolution) => (resolution.decidedYear ?? 0) * 12 + (resolution.decidedMonth ?? 0);

// Kad se ništa ne glasa (REQ-SW-1412): predlaganje je glavna radnja, a ispod su posljednje odluke Skupštine.
function UnQuietAssembly({ organization, canPropose, onNavigate }) {
  const decided = organization.resolutions.filter(({ status }) => status !== 'pending')
    .sort((a, b) => decidedAt(b) - decidedAt(a) || b.resolutionNumber - a.resolutionNumber).slice(0, RECENT);
  return (
    <div className="ks-un-quiet">
      <p>{canPropose ? 'Ništa se ne glasa. Tvoja članica može pokrenuti novu rezoluciju.' : 'Ništa se ne glasa. Rezolucije predlažu članice.'}</p>
      {canPropose ? <GameButton variant="primary" onClick={() => onNavigate('resolutions', 'composer')}>Predloži rezoluciju</GameButton> : null}
      <h4>Posljednje odluke</h4>
      {decided.length ? (
        <ul className="ks-un-decided">
          {decided.map((resolution) => (
            <li key={resolution.id}>
              <button type="button" className="ks-un-resolution" onClick={() => onNavigate('resolutions', unResolutionSection(resolution), resolution.id)}>
                <strong>#{resolution.resolutionNumber} · {resolution.title}</strong>
                <Chip tone={resolution.isEnforced ? 'green' : resolution.status === 'rejected' ? 'red' : 'neutral'}>{resolveUnResolutionStatusLabel(resolution)}</Chip>
                <small>{formatUnInGameDate(resolution.decidedYear, resolution.decidedMonth)} · ZA {resolution.yesVotes} / PROTIV {resolution.noVotes}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="ks-tone-quiet">UN još nije donio nijednu odluku.</p>}
    </div>
  );
}

export default UnQuietAssembly;
