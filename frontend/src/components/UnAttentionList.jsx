import UnVoteProgress from './UnVoteProgress';

// Lista stavki koje traze paznju na Pregledu (REQ-SW-208); svaka vodi pravo u odgovarajucu celinu.
function UnAttentionList({ items, memberCount, majorityThreshold, onNavigate }) {
  if (items.length === 0) {
    return (
      <div className="un-empty-state is-calm">
        <strong>Sve je mirno</strong>
        <p className="muted-text">Nema otvorenih glasanja ni clanica u prekrsaju.</p>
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
            {item.votes ? <span className="muted-text">ZA {item.votes.yes} · PROTIV {item.votes.no} · prag {majorityThreshold}</span> : null}
            {item.detail ? <span className="muted-text">{item.detail}</span> : null}
          </div>
          <button type="button" className="button secondary" onClick={() => onNavigate(item.target.tab, item.target.section)}>
            {item.action}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default UnAttentionList;
