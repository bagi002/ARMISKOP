import UnVoteProgress from './UnVoteProgress';
import { GameButton } from './ui';


// Lista stavki koje traze paznju na Pregledu (REQ-SW-208); svaka vodi pravo u odgovarajucu celinu.
function UnAttentionList({ items, memberCount, majorityThreshold, onNavigate }) {
  if (items.length === 0) {
    return (
      <div className="un-empty-state is-calm">
        <strong>Sve je mirno</strong>
        <p className="ui-muted">Nema otvorenih glasanja ni članica u prekršaju.</p>
      </div>
    );
  }

  return (
    <ul className="un-attention-list">
      {items.map((item) => (
        <li key={item.key} className={`un-attention-item is-${item.tone}`}>
          <div className="un-attention-copy">
            <small>{item.kind}</small>
            <strong>{item.title}</strong>
            {item.votes ? (
              <UnVoteProgress compact yesVotes={item.votes.yes} noVotes={item.votes.no}
                memberCount={memberCount} majorityThreshold={majorityThreshold} />
            ) : null}
            {item.votes ? <span className="ui-muted">ZA {item.votes.yes} · PROTIV {item.votes.no} · prag {majorityThreshold}</span> : null}
            {item.detail ? <span className="ui-muted">{item.detail}</span> : null}
          </div>
          <GameButton onClick={() => onNavigate(item.target.tab, item.target.section, item.target.resolutionId)}>
            {item.action}
          </GameButton>
        </li>
      ))}
    </ul>
  );
}

export default UnAttentionList;
