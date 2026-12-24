import { useMemo } from 'react';
import useSavedGameMap from '../../hooks/useSavedGameMap';
import { buildSavedGameFacts, buildSavedGameMap, findScenarioForGame } from '../../utils/libraryUi';
import { Chip, GameButton } from '../ui';
import LibraryFacts from './LibraryFacts';
import LibraryPreview from './LibraryPreview';

// Pregled izabrane sačuvane partije (REQ-SW-584, REQ-SW-960, REQ-SW-1460): sadašnja karta (do nje početna karta
// scenarija ili neutralan pregled), naziv, mod, moja država, datum, potez i kasa. "Nastavi" / "Uđi u partiju" vodi u postojeći tok; brisanje je odvojena radnja sa potvrdom.
function SavedGameDetail({ entry, catalog, onDelete, isDeleting, desk = false }) {
  const scenario = useMemo(() => findScenarioForGame(entry, catalog), [entry, catalog]);
  const facts = useMemo(() => buildSavedGameFacts(entry), [entry]);
  const { record, isLoading: isMapLoading } = useSavedGameMap(entry.id);
  const mini = useMemo(() => (record ? buildSavedGameMap(record, entry.myState?.id) : null), [record, entry.myState?.id]);
  const current = mini ? { mini, label: `Sadašnja karta partije „${entry.name}“` } : null;
  const startCaption = scenario ? `Početna karta scenarija „${scenario.name}“` : null;
  const isGm = entry.mode.key === 'gm' || entry.mode.key === 'gm_multiplayer';
  const resume = <GameButton variant="primary" to={entry.to} shortcut="Enter">{entry.actionLabel}</GameButton>;
  const remove = <GameButton variant="danger" onClick={onDelete} busy={isDeleting} busyLabel="Brisanje…" shortcut="Del">Obriši partiju</GameButton>;
  const preview = <LibraryPreview mapId={scenario?.id ?? null} version={scenario?.updatedAt ?? null}
    current={current} caption={current ? `Sadašnja karta · ${entry.dateLabel}` : startCaption}
    neutralTitle={entry.mapLabel} neutralNote={isMapLoading ? 'Učitavanje sadašnje karte…' : 'Ova partija nema kartu za prikaz.'} />;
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
