import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { chronicleLinkTarget } from '../../utils/chronicleUi';
import OwnedLink from '../multiplayer/OwnedLink';
import { usePaper } from './PaperContext';

// Veze iz vijesti ka državama, gradovima, ratovima i drugim dosijeima; ista veza se ne ponavlja.
function PaperLinks({ links }) {
  const { ownsState } = useMultiplayer();
  const { simulationId, onNavigate } = usePaper();
  if (!links?.length) return null;
  const unique = new Map();
  links.forEach((link) => {
    const key = `${link.kind}:${link.id}`;
    if (!unique.has(key)) unique.set(key, link);
  });
  return (
    <p className="paper-links">
      <span className="paper-links-label">Povezano</span>
      {Array.from(unique, ([key, link]) => {
        const to = chronicleLinkTarget(simulationId, link);
        return link.kind === 'state'
          ? <OwnedLink key={key} owned={ownsState(link.id)} to={to} className="paper-link" onClick={onNavigate}>{link.label}</OwnedLink>
          : <Link key={key} to={to} className="paper-link" onClick={onNavigate}>{link.label}</Link>;
      })}
    </p>
  );
}

export default PaperLinks;
