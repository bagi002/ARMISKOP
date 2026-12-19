import { StatTile } from '../ui';

// Zaglavlje dosijea drzave ili grada (REQ-SW-587, UI-06): traka u boji drzave, amblem, naslov, oznake,
// veze, akcije i red StatTile plocica. `color` je boja drzave iz podataka.
function DossierHeader({ color, emblem, eyebrow, title, badges = null, relation = null, links = null, actions = null, tiles = [], titleSlot = null }) {
  return (
    <header className="dossier-header ui-main-panel" style={{ '--dossier-color': color ?? 'var(--ui-gold)' }}>
      <div className="dossier-strip" aria-hidden="true" />
      <div className="dossier-top">
        <span className="ui-eyebrow">{eyebrow}</span>
        {links ? <nav className="dossier-links" aria-label="Veze">{links}</nav> : null}
      </div>
      <div className="dossier-identity">
        <span className="dossier-emblem" aria-hidden="true">{emblem}</span>
        <div className="dossier-title">
          {titleSlot ?? (
            <div className="dossier-name-row">
              <h1 className="ui-title">{title}</h1>
              {badges}
            </div>
          )}
          {relation ? <div className="dossier-relation">{relation}</div> : null}
        </div>
        {actions ? <div className="dossier-actions">{actions}</div> : null}
      </div>
      {tiles.length ? (
        <div className="dossier-tiles">
          {tiles.map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} trend={tile.trend} />)}
        </div>
      ) : null}
    </header>
  );
}

export default DossierHeader;
