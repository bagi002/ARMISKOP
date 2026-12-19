import { GamePanel } from '../ui';

// Runde kao vremenska linija (REQ-SW-627): runda → gubici, najnovija prva.
function BattleRoundTimeline({ entries }) {
  return (
    <GamePanel className="br-rounds" eyebrow="Runde" title="Tok bitke">
      {entries.length === 0 ? <p className="so-note">Nijedna runda još nije odigrana; prva se izvršava pri sljedećem potezu.</p> : (
        <ol className="br-timeline">
          {entries.map((entry) => (
            <li key={entry.key} className={`tone-${entry.tone}`}>
              <span className="br-timeline-when"><b>{entry.title}</b><small>{entry.date}</small></span>
              <span className="br-timeline-body">
                <strong>{entry.headline}</strong>
                <small>{entry.lossText}{entry.adjusted ? ' · ručno korigovan obračun' : ''}</small>
              </span>
            </li>
          ))}
        </ol>
      )}
    </GamePanel>
  );
}

export default BattleRoundTimeline;
