import { buildTopRankings } from '../../utils/headquartersUi';
import { GamePanel } from '../ui';

// Globalne top liste na Stabu (REQ-SW-584): top 3 po budzetu, teritoriji, snazi vojske i znanju.
function TopStatesGrid({ states }) {
  return (
    <section className="hq-top-grid" aria-label="Top drzave">
      {buildTopRankings(states).map((ranking) => (
        <GamePanel key={ranking.key} as="article" eyebrow="Top 3" title={ranking.title} chamfered={false}>
          <ol className="hq-top-list">
            {ranking.rows.length ? ranking.rows.map((row) => (
              <li key={row.id}>
                <span>{row.name}</span>
                <strong>{row.value}</strong>
              </li>
            )) : <li>—</li>}
          </ol>
        </GamePanel>
      ))}
    </section>
  );
}

export default TopStatesGrid;
