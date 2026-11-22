import { Chip, GameButton } from '../ui';

// Brifing izabrane partije na ekranu "Ucitaj partiju" (REQ-SW-584, UI-03).
function LoadGameBriefing({ entry, onDelete, isDeleting }) {
  if (!entry) {
    return (
      <aside className="mm-briefing mm-load-briefing" aria-label="Izabrana partija">
        <span className="mm-briefing-eyebrow">Arhiva operacija</span>
        <h3>Jos nema partija</h3>
        <p>Izaberi „Nova igra” u glavnom meniju i zapocni prvu partiju.</p>
        <GameButton variant="primary" to="/simulations/new">Nova igra</GameButton>
      </aside>
    );
  }

  const stats = [
    { label: 'Potez', value: entry.turnNumber },
    { label: 'Datum', value: entry.dateLabel },
    { label: 'Drzave', value: entry.stateCount }
  ];

  return (
    <aside className="mm-briefing mm-load-briefing" aria-label="Izabrana partija" aria-live="polite">
      <span className="mm-briefing-eyebrow">Igrano: {entry.lastPlayedLabel}</span>
      <h3>{entry.name}</h3>
      <div className="mm-load-chips">
        <Chip tone={entry.mode.tone}>{entry.mode.title}</Chip>
        <Chip>{entry.mapLabel}</Chip>
      </div>
      <dl className="mm-briefing-stats">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
      {entry.players.length ? (
        <div className="mm-load-players" aria-label="Igraci">
          {entry.players.map((player) => (
            <Chip key={player.id} color={player.color ?? undefined} tone={entry.continueAs?.id === player.id ? 'gold' : 'neutral'}>
              {player.name} · {player.stateCount}
            </Chip>
          ))}
        </div>
      ) : null}
      <div className="mm-load-actions">
        <GameButton variant="primary" to={entry.to} shortcut="Enter">{entry.actionLabel}</GameButton>
        <GameButton variant="danger" onClick={onDelete} disabled={isDeleting} shortcut="Del">
          {isDeleting ? 'Brisanje...' : 'Obrisi'}
        </GameButton>
      </div>
    </aside>
  );
}

export default LoadGameBriefing;
