import MapColorInput from './MapColorInput';
import MapLayoutStateRow from './MapLayoutStateRow';
import { formatMapKm2, groupLayoutEntries } from '../../utils/mapUi.js';

function WishSummary({ wishes }) {
  if (wishes.length === 0) {
    return <p className="map-panel-hint">Za svaku državu možeš izabrati sa kim mora graniciti.</p>;
  }
  const unmet = wishes.filter((wish) => wish.satisfied === false).length;
  if (wishes.some((wish) => wish.satisfied === null)) return <p className="map-panel-hint">Provjeravam granice...</p>;
  return unmet === 0
    ? <p className="map-panel-status ok">Sve željene granice su ispunjene.</p>
    : <p className="map-panel-status warn">Neispunjene granice: {unmet}. Isprekidane linije na mapi pokazuju koje države treba spojiti.</p>;
}

function MapLayoutPanel({ editor, entries, groups, colorOf, wishes, allowWishes }) {
  const items = groupLayoutEntries(entries.filter((entry) => entry.km2 > 0), groups);
  const totalKm2 = entries.reduce((sum, entry) => sum + entry.km2, 0);
  const rowProps = { editor, entries, colorOf, wishes, allowWishes };

  return (
    <aside className="map-layout-panel" aria-label="Države na mapi">
      <div className="map-panel-header">
        <h3>Države</h3>
        <span className="muted-text">{formatMapKm2(totalKm2)}</span>
      </div>
      {allowWishes ? <WishSummary wishes={wishes} /> : null}
      <ul className="map-panel-list">
        {items.map((item) => (item.type === 'state' ? (
          <MapLayoutStateRow key={item.entry.key} entry={item.entry} {...rowProps} />
        ) : (
          <li key={item.group.key} className="map-panel-group">
            <div className="map-panel-group-header">
              <MapColorInput
                value={colorOf(item.group.key)}
                onCommit={(color) => editor.actions.setGroupColor(item.group.key, color)}
                label={`Boja konfederacije ${item.group.name} (članice dobijaju nijanse)`}
              />
              <strong>{item.group.name}</strong>
              <span className="map-panel-tag">konfederacija</span>
            </div>
            <ul className="map-panel-list">
              {item.members.map((member) => <MapLayoutStateRow key={member.key} entry={member} nested {...rowProps} />)}
            </ul>
          </li>
        )))}
      </ul>
      {entries.some((entry) => entry.km2 <= 0) ? (
        <p className="map-panel-hint">Države bez teritorije nisu na mapi.</p>
      ) : null}
    </aside>
  );
}

export default MapLayoutPanel;
