import { formatTerritory } from '../utils/simulationWarsUi';

// Okupacione zone sa udelom vracanja (0 = zadrzava drzalac, 100% = vraca se sve).
function PeaceZoneList({ zones, nameOf, cellKm2, onShareChange, isBusy }) {
  if (zones.length === 0) {
    return <p className="muted-text">Nema okupiranih zona koje ovaj sporazum poravnava.</p>;
  }

  return (
    <ul className="peace-zone-list">
      {zones.map((zone) => {
        const skipped = zone.locals.length - zone.settledLocals.length;
        const percent = Math.round(zone.returnShare * 100);
        return (
          <li key={zone.key} className={`peace-zone-item ${zone.unassignedLocals?.length ? 'unassigned' : zone.returnLocals.length > 0 ? 'return' : 'annex'}`}>
            <div>
              <strong>{nameOf(zone.holderStateId)} drzi zemlju drzave {nameOf(zone.officialStateId)}</strong>
              <span className="muted-text">
                {formatTerritory(zone.settledLocals.length * cellKm2)}: vraca se {formatTerritory(zone.returnLocals.length * cellKm2)},
                {' '}zadrzava {formatTerritory(zone.annexLocals.length * cellKm2)}
                {zone.unassignedLocals?.length ? `, nerasporedjeno ${formatTerritory(zone.unassignedLocals.length * cellKm2)}` : ''}
                {zone.isManual ? ' (rucno na mapi)' : zone.isUnassigned ? ' (ceka raspored)' : zone.isOverride ? ' (udeo zadat)' : ' (po principu)'}
                {skipped > 0 ? ` · ${skipped} celija u bitci koja nastavlja ostaje okupirano` : ''}
              </span>
            </div>
            <div className="peace-zone-actions">
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={percent}
                aria-label={`Udeo vracanja zone ${nameOf(zone.holderStateId)} / ${nameOf(zone.officialStateId)}`}
                onChange={(event) => onShareChange(zone, Number(event.target.value) / 100)}
                disabled={isBusy}
              />
              <span className="peace-zone-percent">{percent}%</span>
              <button type="button" className="peace-zone-choice" onClick={() => onShareChange(zone, 0)} disabled={isBusy}>Zadrzi</button>
              <button type="button" className="peace-zone-choice" onClick={() => onShareChange(zone, 1)} disabled={isBusy}>Vrati</button>
              <button type="button" className={`peace-zone-choice ${zone.isOverride ? '' : 'active'}`}
                onClick={() => onShareChange(zone, null)} disabled={isBusy || !zone.isOverride}>
                Po principu
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default PeaceZoneList;
