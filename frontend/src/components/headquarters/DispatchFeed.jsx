import { Link } from 'react-router-dom';
import { TOUR } from '../../tutorial/tutorialTargets';
import { EmptyState, GamePanel } from '../ui';

const CATEGORY_LABELS = { war: 'Rat', economy: 'Ekonomija', industry: 'Industrija', politics: 'Politika', un: 'UN', record: 'Rekord' };

// Depese sa posljednjeg poteza na Stabu (REQ-SW-584, UI-04): naslovi hronike, cijelo izdanje je u Hronici.
function DispatchFeed({ feed, simulationId }) {
  return (
    <GamePanel className="hq-feed" data-tour={TOUR.hqFeed} eyebrow="Posljednji potez" title="Depese">
      {feed.length === 0 ? <EmptyState title="Nema depesa" message="Vijesti stizu poslije prvog obracunatog poteza." /> : (
        <ul className="hq-feed-list">
          {feed.map((entry) => (
            <li key={entry.key}>
              <span className={`hq-feed-tag tag-${entry.category}`}>{CATEGORY_LABELS[entry.category] ?? entry.category}</span>
              <span>{entry.title}</span>
            </li>
          ))}
        </ul>
      )}
      <Link to={`/simulations/${simulationId}/chronicle`} className="hq-feed-more">Cijela hronika ›</Link>
    </GamePanel>
  );
}

export default DispatchFeed;
