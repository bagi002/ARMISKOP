import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import OwnedLink from '../multiplayer/OwnedLink';
import ChronicleCabinet from './ChronicleCabinet';
import ChronicleResolutionDocument from './ChronicleResolutionDocument';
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
      <span className="paper-links-label">Povezano</span>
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

function ChronicleStoryExtras({ story, simulationId, onNavigate }) {
  return (
    <>
      <ChronicleResolutionDocument document={story.document} />
      <ChronicleCabinet cabinet={story.cabinet} />
      <ChronicleLinks links={story.links} simulationId={simulationId} onNavigate={onNavigate} />
    </>
  );
}

// Na naslovnoj strani kratka vijest se može otvoriti bez prelaska u rubriku.
function ChronicleStory({ story, simulationId, variant = 'story', onNavigate }) {
  const lead = variant === 'lead';
  const facts = <ChronicleFacts details={story.details} title={FACTS_TITLES[story.type] ?? (lead ? 'U brojkama' : null)} />;
  const extras = <ChronicleStoryExtras story={story} simulationId={simulationId} onNavigate={onNavigate} />;
  if (variant === 'brief') {
    return (
      <li className="paper-brief">
        <details>
          <summary>
            <span className={`paper-kicker ${story.category}`}>{CATEGORY_LABELS[story.category] ?? story.category}</span>
            <span className="paper-brief-title">{story.title}</span>
          </summary>
          {story.body ? <p className="paper-story-body">{story.body}</p> : null}
          {facts}
          {extras}
        </details>
      </li>
    );
  }
  const Heading = lead ? 'h2' : 'h3';
  const body = story.body ? <p className={lead ? 'paper-lead-body' : 'paper-story-body'}>{story.body}</p> : null;
  return (
    <article className={lead ? 'paper-lead' : `paper-story${story.document ? ' has-document' : ''}`}>
      <Kicker category={story.category} />
      <Heading className={lead ? 'paper-lead-title' : 'paper-story-title'}>{story.title}</Heading>
      {lead ? <div className="paper-lead-grid">{body}{facts}</div> : <>{body}{facts}</>}
      {extras}
    </article>
  );
}

export default ChronicleStory;
