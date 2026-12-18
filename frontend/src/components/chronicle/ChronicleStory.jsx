import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import OwnedLink from '../multiplayer/OwnedLink';
import ChronicleCabinet, { ChronicleCabinetToggle } from './ChronicleCabinet';
import ChronicleResolutionDocument, { ChronicleResolutionToggle } from './ChronicleResolutionDocument';
import { chronicleLinkTarget } from '../../utils/chronicleUi';

const CATEGORY_LABELS = { war: 'Rat', economy: 'Ekonomija', industry: 'Industrija', politics: 'Politika', un: 'UN', record: 'Rekord' };

function ChronicleLinks({ links, simulationId, onNavigate }) {
  const { ownsState } = useMultiplayer();
  if (!links?.length) return null;
  const uniqueLinks = new Map();
  links.forEach((link) => {
    const key = `${link.kind}:${link.id}`;
    if (!uniqueLinks.has(key)) uniqueLinks.set(key, link);
  });
  return (
    <p className="paper-links">
      <span className="paper-links-label">Vidi:</span>
      {Array.from(uniqueLinks, ([key, link]) => {
        const to = chronicleLinkTarget(simulationId, link);
        if (link.kind === 'state') {
          return (
            <OwnedLink key={key} owned={ownsState(link.id)} to={to} className="paper-link" onClick={onNavigate}>
              {link.label}
            </OwnedLink>
          );
        }
        return <Link key={key} to={to} className="paper-link" onClick={onNavigate}>{link.label}</Link>;
      })}
    </p>
  );
}

function Kicker({ category }) {
  return <p className={`paper-kicker ${category}`}>{CATEGORY_LABELS[category] ?? category}</p>;
}

// Naslov kutije sa detaljima zavisi od vrste vesti (REQ-SW-923).
const FACTS_TITLES = { peace: 'Odredbe sporazuma', ceasefire: 'Odredbe primirja', war_end: 'Ishod rata', war_start: 'Strane u ratu', uprising: 'Ustanak' };

function ChronicleFacts({ details, title }) {
  if (!details?.length) return null;
  return (
    <aside className="paper-facts">
      {title ? <h4>{title}</h4> : null}
      <ul>{details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
    </aside>
  );
}

// variant: lead (naslovna vest), story (clanak u stupcu) ili brief (kratka vest u bocnoj koloni).
function ChronicleStory({ story, simulationId, variant = 'story', onNavigate }) {
  if (variant === 'brief') {
    return (
      <li className="paper-brief">
        <span className={`paper-brief-tag ${story.category}`}>{CATEGORY_LABELS[story.category] ?? story.category}</span>
        <span>{story.title}</span>
        <ChronicleResolutionToggle document={story.document} />
        <ChronicleCabinetToggle cabinet={story.cabinet} />
      </li>
    );
  }
  if (variant === 'lead') {
    return (
      <article className="paper-lead">
        <Kicker category={story.category} />
        <h2 className="paper-lead-title">{story.title}</h2>
        <div className="paper-lead-grid">
          <p className="paper-lead-body">{story.body}</p>
          <ChronicleFacts details={story.details} title={FACTS_TITLES[story.type] ?? 'U brojkama'} />
        </div>
        <ChronicleResolutionDocument document={story.document} />
        <ChronicleCabinet cabinet={story.cabinet} />
        <ChronicleLinks links={story.links} simulationId={simulationId} onNavigate={onNavigate} />
      </article>
    );
  }
  return (
    <article className={`paper-story${story.document ? ' has-document' : ''}`}>
      <Kicker category={story.category} />
      <h3 className="paper-story-title">{story.title}</h3>
      <p className="paper-story-body">{story.body}</p>
      <ChronicleFacts details={story.details} title={FACTS_TITLES[story.type]} />
      <ChronicleResolutionDocument document={story.document} />
      <ChronicleCabinet cabinet={story.cabinet} />
      <ChronicleLinks links={story.links} simulationId={simulationId} onNavigate={onNavigate} />
    </article>
  );
}

export default ChronicleStory;
