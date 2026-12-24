import MapColorInput from './MapColorInput';
import { formatMapKm2 } from '../../utils/mapUi.js';

function WishChip({ wish, otherName, onRemove }) {
  const status = wish.satisfied === null ? 'pending' : wish.satisfied ? 'met' : 'unmet';
  const title = status === 'met' ? 'Granice se - klikni da ukloniš želju'
    : status === 'unmet' ? 'Ne granice se - pomjeri države ili pokreni automatski raspored' : 'Računam...';
  return (
    <button type="button" className={`map-wish-chip ${status}`} onClick={onRemove} title={title}>
      <span aria-hidden="true">{status === 'met' ? '✓' : status === 'unmet' ? '!' : '…'}</span>
      {otherName}
      <span className="map-wish-chip-remove" aria-hidden="true">×</span>
    </button>
  );
}

function MapLayoutStateRow({ entry, editor, entries, colorOf, wishes, allowWishes, nested = false }) {
  const { actions, state, highlightKey, setHighlightKey } = editor;
  const isLocked = state.locked.includes(entry.key);
  const ownWishes = wishes.filter((wish) => wish.left === entry.key || wish.right === entry.key);
  const wishedKeys = new Set(ownWishes.map((wish) => (wish.left === entry.key ? wish.right : wish.left)));
  const candidates = entries.filter((other) => other.key !== entry.key && !wishedKeys.has(other.key) && other.km2 > 0);
  const nameOf = (key) => entries.find((other) => other.key === key)?.name ?? key;

  return (
    <li
      className={`map-panel-row ${highlightKey === entry.key ? 'highlighted' : ''} ${nested ? 'nested' : ''}`}
      onPointerEnter={() => setHighlightKey(entry.key)}
      onPointerLeave={() => setHighlightKey(null)}
    >
      <MapColorInput value={colorOf(entry.key)} onCommit={(color) => actions.setColor(entry.key, color)} label={`Boja: ${entry.name}`} />
      <div className="map-panel-row-main">
        <div className="map-panel-row-title">
          <strong>{entry.name}</strong>
          <span className="muted-text">{formatMapKm2(entry.km2)}</span>
        </div>
        {allowWishes ? (
          <div className="map-panel-wishes">
            {ownWishes.map((wish) => {
              const other = wish.left === entry.key ? wish.right : wish.left;
              return <WishChip key={other} wish={wish} otherName={nameOf(other)} onRemove={() => actions.toggleWish(entry.key, other)} />;
            })}
            {candidates.length > 0 ? (
              <select
                className="map-wish-select"
                value=""
                onChange={(event) => event.target.value && actions.toggleWish(entry.key, event.target.value)}
                aria-label={`Država sa kojom ${entry.name} mora graničiti`}
              >
                <option value="">+ mora graničiti sa...</option>
                {candidates.map((other) => <option key={other.key} value={other.key}>{other.name}</option>)}
              </select>
            ) : null}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        className={`map-lock-button ${isLocked ? 'active' : ''}`}
        onClick={() => actions.toggleLock(entry.key)}
        aria-pressed={isLocked}
        title={isLocked ? 'Otkljucaj (automatski raspored može da je pomjeri)' : 'Zaključaj položaj'}
      >
        {isLocked ? '🔒' : '🔓'}
      </button>
    </li>
  );
}

export default MapLayoutStateRow;
