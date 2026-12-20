import { useMemo } from 'react';
import { buildSavedGameFacts, findScenarioForGame } from '../../utils/libraryUi';
import { Chip, GameButton } from '../ui';
import LibraryFacts from './LibraryFacts';
import LibraryPreview from './LibraryPreview';

// Pregled izabrane sačuvane partije (REQ-SW-584, REQ-SW-960): karta scenarija ili neutralan pregled, naziv, mod,
// datum, potez i uloga. "Nastavi" / "Uđi u partiju" vodi u postojeći tok; brisanje je odvojena radnja sa potvrdom.
function SavedGameDetail({ entry, catalog, onDelete, isDeleting, desk = false }) {
  const scenario = useMemo(() => findScenarioForGame(entry, catalog), [entry, catalog]);
  const facts = useMemo(() => buildSavedGameFacts(entry), [entry]);
  const isGm = entry.mode.key === 'gm' || entry.mode.key === 'gm_multiplayer';
  const resume = <GameButton variant="primary" to={entry.to} shortcut="Enter">{entry.actionLabel}</GameButton>;
  const remove = <GameButton variant="danger" onClick={onDelete} busy={isDeleting} busyLabel="Brisanje…" shortcut="Del">Obriši partiju</GameButton>;
  const preview = <LibraryPreview mapId={scenario?.id ?? null} version={scenario?.updatedAt ?? null}
    caption={scenario ? `Početna karta scenarija „${scenario.name}“` : null}
    neutralTitle={entry.mapLabel} neutralNote="Karta ove mape nije u katalogu scenarija." />;
  const factsAndPlayers = (
    <>
      <LibraryFacts facts={facts} />
      {entry.players.length > 1 ? (
        <ul className="mm-library-players" aria-label="Igrači">
          {entry.players.map((player) => (
            <li key={player.id}>
              <Chip tone={entry.continueAs?.id === player.id ? 'gold' : 'neutral'}>{player.name} · {player.stateCount}</Chip>
            </li>
          ))}
        </ul>
      ) : null}
      {isGm ? <p className="mm-library-note">Razvoj GM modova je pauziran; sačuvana partija se i dalje otvara.</p> : null}
    </>
  );
  const labels = <div className="mm-library-chips"><Chip tone={entry.mode.tone}>{entry.mode.title}</Chip><Chip>{entry.mapLabel}</Chip></div>;
  if (desk) return (
    <div className="ks-saved-game">
      <header className="ks-saved-game-head">
        <div><h3 className="mm-library-title">{entry.name}</h3>{labels}</div>
        {resume}
      </header>
      <div className="ks-saved-game-body">
        {preview}
        <section className="mm-library-info" aria-label="Podaci partije">
          {factsAndPlayers}
          <div className="mm-library-actions">{remove}</div>
        </section>
      </div>
    </div>
  );
  return (
    <>
      {preview}
      <div className="mm-library-info">
        <span className="mm-library-eyebrow">
          {entry.lastPlayedLabel === 'Nepoznato' ? 'Sačuvana partija' : `Igrano: ${entry.lastPlayedLabel.toLowerCase()}`}
        </span>
        <h3 className="mm-library-title">{entry.name}</h3>
        {labels}
        {factsAndPlayers}
        <div className="mm-library-actions">{resume}{remove}</div>
      </div>
    </>
  );
}

export default SavedGameDetail;
