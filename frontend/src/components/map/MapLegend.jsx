import { formatMapKm2 } from '../../utils/mapUi.js';
import StateOwnerChip from '../StateOwnerChip';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { buildOwnerLegend } from '../../utils/multiplayerOwnershipUi';
import { formatMapInfo } from '../../utils/mapScreenUi';
import { Chip } from '../ui';
import { TOUR } from '../../tutorial/tutorialTargets';
import { GUERRILLA_FOG_NOTE } from '../../../../shared/map/guerrillaFog.js';

// Vlasnici u partiji sa igracima (REQ-SW-582): igraci u svojim bojama; AI stavka samo u GM (REQ-SW-604).
function OwnerLegend({ entries }) {
  const multiplayer = useMultiplayer();
  const owners = buildOwnerLegend({
    usesSeats: multiplayer.usesSeats,
    players: multiplayer.players,
    hasAiStates: entries.some((entry) => multiplayer.isAiState?.(entry.key)),
    playerId: multiplayer.player?.id ?? null,
    showAiStates: Boolean(multiplayer.canUseGmTools)
  });
  if (!owners.length) return null;
  return (
    <div className="map-legend-owners" aria-label="Vlasnici država">
      {owners.map((owner) => <Chip key={owner.key} color={owner.color ?? undefined} tone={owner.tone}>{owner.label}</Chip>)}
    </div>
  );
}

// Objasnjenja vojnih slojeva koji su trenutno na mapi (okupacija, magla, bitka, gerila).
function buildMilitaryNotes({ hasHatch, hasFog, hasBattles, hasGuerrilla }) {
  return [
    hasHatch && { key: 'hatch', mark: <span className="map-legend-swatch hatch" aria-hidden="true" />,
      text: 'Okupacija: boja je države koja drži teritoriju, a pruge su boja zvanične države do mira ili kraja rata.' },
    hasFog && { key: 'fog', mark: <span className="map-legend-swatch map-legend-fog" aria-hidden="true" />,
      text: `Magla rata krije tuđe jedinice, baze i bitke van vidokruga (tvoja teritorija +2 polja, jedinice +3, baze +5, tvoje bitke). ${GUERRILLA_FOG_NOTE}` },
    hasBattles && { key: 'battle', mark: <span className="map-legend-battle" aria-hidden="true">✕</span>,
      text: 'Bitka: lijevo je boja napadača, desno branioca. Klik je otvara.' },
    hasGuerrilla && { key: 'guerrilla', mark: <span className="map-legend-battle is-guerrilla" aria-hidden="true">G</span>,
      text: 'Gerilska jedinica vlade u egzilu.' }
  ].filter(Boolean);
}

// Legenda lijevo ispod alata (REQ-SW-586, REQ-SW-955): drzave u Atlasu se listaju zasebno, a vojne oznake u Stabu
// ostaju vidljive ispod njih. Moje drzave su na vrhu sa zlatnom oznakom (REQ-SW-616).
function MapLegend({ entries, highlightKey, onHover, map = null, hasHatch, hasBattles = false, hasFog = false, hasGuerrilla = false, onClose = null, expandMilitary = true }) {
  const notes = buildMilitaryNotes({ hasHatch, hasFog, hasBattles, hasGuerrilla });
  return (
    <aside className="map-legend map-float-legend ui-panel" aria-label="Legenda mape" data-tour={TOUR.mapLegend}>
      <header className="map-float-head">
        <h3 className="ui-title">Legenda</h3>
        {onClose ? <button type="button" className="ui-modal-close" onClick={onClose}>Sakrij</button> : null}
      </header>
      <OwnerLegend entries={entries} />
      <ul className="map-legend-list" tabIndex={0} aria-label="Boje na mapi">
        {entries.map((entry) => (
          <li
            key={entry.key}
            className={[highlightKey === entry.key ? 'highlighted' : '', entry.isMine ? 'is-mine' : ''].filter(Boolean).join(' ')}
            onPointerEnter={() => onHover(entry.key)}
            onPointerLeave={() => onHover(null)}
          >
            <span className="map-legend-swatch" style={{ background: entry.color }} />
            <span className="map-legend-name">
              <span>{entry.name} <StateOwnerChip stateId={entry.key} /></span>
              {entry.group ? <small className="muted-text">{entry.group}</small> : null}
            </span>
            <span className="muted-text">{formatMapKm2(entry.km2)}</span>
          </li>
        ))}
      </ul>
      {notes.length ? (
        <details className="map-legend-military" data-ui-variant="stab" open={expandMilitary}>
          <summary>Vojne oznake ({notes.length})</summary>
          {notes.map((note) => <div key={note.key} className="map-legend-hatch">{note.mark}<p>{note.text}</p></div>)}
        </details>
      ) : null}
      {map ? <p className="map-legend-scale">{formatMapInfo(map)}</p> : null}
    </aside>
  );
}

export default MapLegend;
