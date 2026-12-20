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
  const actions = (
    <div className="mm-library-actions">
      <GameButton variant="primary" to={entry.to} shortcut="Enter">{entry.actionLabel}</GameButton>
      <GameButton variant="danger" onClick={onDelete} busy={isDeleting} busyLabel="Brisanje…" shortcut="Del">Obriši partiju</GameButton>
    </div>
  );
  return (
    <>
      <LibraryPreview mapId={scenario?.id ?? null} version={scenario?.updatedAt ?? null}
        caption={scenario ? `Početna karta scenarija „${scenario.name}“` : null}
        neutralTitle={entry.mapLabel} neutralNote="Karta ove mape nije u katalogu scenarija." />
      <div className="mm-library-info">
        <span className="mm-library-eyebrow">
          {entry.lastPlayedLabel === 'Nepoznato' ? 'Sačuvana partija' : `Igrano: ${entry.lastPlayedLabel.toLowerCase()}`}
        </span>
        <h3 className="mm-library-title">{entry.name}</h3>
        <div className="mm-library-chips">
          <Chip tone={entry.mode.tone}>{entry.mode.title}</Chip>
          <Chip>{entry.mapLabel}</Chip>
        </div>
        {desk ? actions : null}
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
        {!desk ? actions : null}
      </div>
    </>
  );
}

export default SavedGameDetail;
