import { useMemo } from 'react';
import { resolveEntryRole } from '../../utils/libraryUi';
import { resolveMenuBriefing } from '../../utils/mainMenuBriefing';
import { readSeat } from '../../utils/multiplayerSeat';
import { Chip, ErrorState, GameButton, GamePanel } from '../ui';

// Desni panel glavnog menija (REQ-SW-569, REQ-SW-959): pregled posljednje SP/MP partije sa imenom, modom i
// potezom, ili jasan sljedeći korak kada partije nema, kada su sačuvane samo GM partije ili kada spisak nije učitan.
function LastGameBriefing({ state, onNewGame, onOpenLibrary, desk = false }) {
  const briefing = useMemo(() => resolveMenuBriefing(state, { readSeat }), [state]);

  if (briefing.kind === 'loading') return desk
    ? <aside className="mm-briefing mm-home-briefing" role="status">Učitavanje posljednje partije…</aside>
    : <aside className="mm-briefing mm-home-briefing is-loading" aria-hidden="true" />;

  if (briefing.kind === 'error') {
    return (
      <GamePanel as="aside" main className="mm-briefing mm-home-briefing" aria-label="Posljednja partija">
        <ErrorState title={briefing.title} message={briefing.message} onRetry={state.reload} isRetrying={state.isRetrying}
          action={<GameButton variant="ghost" onClick={onOpenLibrary}>Učitaj partiju</GameButton>} />
      </GamePanel>
    );
  }

  if (briefing.kind !== 'ready') {
    const isFirst = briefing.kind === 'first';
    return (
      <GamePanel as="aside" main className="mm-briefing mm-home-briefing" aria-label="Posljednja partija">
        <h2 className="mm-home-title">{briefing.title}</h2>
        <p>{briefing.message}</p>
        <div className="mm-home-actions">
          {isFirst
            ? <GameButton variant="primary" onClick={onNewGame}>Nova igra</GameButton>
            : <GameButton variant="primary" onClick={onOpenLibrary}>Učitaj partiju</GameButton>}
          {isFirst ? null : <GameButton variant="ghost" onClick={onNewGame}>Nova igra</GameButton>}
        </div>
      </GamePanel>
    );
  }

  const { entry, facts, seatNote, playedNote } = briefing;
  const role = desk && entry.mode.key === 'single_player' ? resolveEntryRole(entry) : seatNote;
  return (
    <GamePanel as="aside" main className="mm-briefing mm-home-briefing is-ready" aria-labelledby="mm-last-title">
      <span className="mm-home-label">{playedNote ? `Posljednja partija · ${playedNote}` : 'Posljednja partija'}</span>
      <h2 className="mm-home-title" id="mm-last-title">{entry.name}</h2>
      <div className="mm-home-chips">
        <Chip tone={entry.mode.tone}>{entry.mode.title}</Chip>
        <Chip>{entry.mapLabel}</Chip>
      </div>
      <dl className="mm-briefing-stats">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd className={fact.numeric ? 'is-numeric' : undefined}>{fact.value}</dd>
          </div>
        ))}
      </dl>
      {role ? <p className="mm-home-seat">{role}</p> : null}
      <div className="mm-home-actions">
        <GameButton variant="primary" to={entry.to}>{desk && entry.continueAs ? entry.actionLabel : 'Nastavi partiju'}</GameButton>
      </div>
    </GamePanel>
  );
}

export default LastGameBriefing;
