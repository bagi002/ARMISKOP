import { Link } from 'react-router-dom';
import { resolveStoryAction } from '../../utils/newspaper/paperReader';
import ChronicleCabinet from '../chronicle/ChronicleCabinet';
import { usePaper } from './PaperContext';
import PaperLinks from './PaperLinks';
import PaperPicture from './PaperPicture';

const CATEGORY_LABELS = { war: 'Rat', economy: 'Ekonomija', industry: 'Industrija', politics: 'Politika', un: 'UN', record: 'Rekord' };
// Naslov kutije sa detaljima zavisi od vrste vijesti (REQ-SW-923).
const FACTS_TITLES = { peace: 'Odredbe sporazuma', ceasefire: 'Odredbe primirja', war_end: 'Ishod rata', war_start: 'Strane u ratu', uprising: 'Ustanak' };

// Duži tekst širokog članka ide u dva stupca, a činjenice ispod njega.
const LONG_BODY = 240;

function PaperFacts({ details, title }) {
  if (!details?.length) return null;
  return (
    <aside className="paper-facts">
      {title ? <h4>{title}</h4> : null}
      <ul>{details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
    </aside>
  );
}

function ContinuedOn({ entry }) {
  const { places, goToPage } = usePaper();
  if (!entry.isContinued) return null;
  const page = places.continuationPages.get(entry.key);
  return (
    <button type="button" className="paper-jump" onClick={() => page && goToPage(page)}>
      {entry.hasDocument ? 'Cijeli tekst rezolucije' : 'Nastavak'} na strani {page ?? '…'}
    </button>
  );
}

// Radnja ispod glavne priče (REQ-SW-1455).
function StoryAction({ story }) {
  const { simulationId, subjects, ownsState, onNavigate } = usePaper();
  const action = resolveStoryAction({ story, subjects, ownsState, simulationId });
  return action ? <p className="paper-action"><Link to={action.to} onClick={onNavigate}>{action.label}</Link></p> : null;
}

// Članak u listu. Izgled zavisi od mjesta: glavna vijest, istaknut članak, članak u koloni ili kratka vijest.
function PaperStory({ block, pictureHeight, isMeasuring }) {
  const { entry, level } = block;
  const { story } = entry;
  const isLead = level === 'lead';
  const Heading = isLead ? 'h2' : 'h3';
  const picture = block.picture ? <PaperPicture picture={block.picture} height={pictureHeight} span={block.span} isMeasuring={isMeasuring} /> : null;
  return (
    <article className={`paper-story is-${level}${entry.isOwn ? ' is-own' : ''}`}>
      {isLead ? null : picture}
      <p className={`paper-kicker ${story.category}`}>
        {CATEGORY_LABELS[story.category] ?? story.category}
        {entry.isOwn ? <span className="paper-own">Tvoja država</span> : null}
      </p>
      <Heading className="paper-story-title">{story.title}</Heading>
      {isLead ? picture : null}
      <div className={`paper-story-text${entry.body.length > LONG_BODY ? ' is-long' : ''}`}>
        {entry.body ? <p className="paper-story-body">{entry.body}</p> : null}
        <PaperFacts details={entry.details} title={FACTS_TITLES[story.type] ?? (isLead ? 'U brojkama' : null)} />
      </div>
      <ChronicleCabinet cabinet={story.cabinet} />
      <ContinuedOn entry={entry} />
      {isLead ? <StoryAction story={story} /> : null}
      <PaperLinks links={story.links} />
    </article>
  );
}

export { PaperFacts };
export default PaperStory;
