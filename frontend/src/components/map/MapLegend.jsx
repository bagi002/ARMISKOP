import { formatMapKm2 } from '../../utils/mapUi.js';
import StateOwnerChip from '../StateOwnerChip';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { buildOwnerLegend } from '../../utils/multiplayerOwnershipUi';
import { Chip } from '../ui';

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
    <div className="map-legend-owners" aria-label="Vlasnici drzava">
      {owners.map((owner) => <Chip key={owner.key} color={owner.color ?? undefined} tone={owner.tone}>{owner.label}</Chip>)}
    </div>
  );
}

// Plutajuca legenda preko mape (REQ-SW-586): mono font, vlasnici u bojama igraca (AI oznaka samo u GM);
// moje drzave su na vrhu sa zlatnom oznakom, okupacija, bitka i magla rata imaju objasnjenje (REQ-SW-616).
function MapLegend({ entries, highlightKey, onHover, hasHatch, hasBattles = false, hasFog = false, hasGuerrilla = false, onClose = null }) {
  return (
    <aside className="map-legend map-float-legend ui-panel" aria-label="Legenda mape">
      <header className="map-float-head">
        <h3 className="ui-eyebrow">Legenda</h3>
        {onClose ? <button type="button" className="ui-modal-close" onClick={onClose} aria-label="Sakrij legendu">✕</button> : null}
      </header>
      <OwnerLegend entries={entries} />
      <ul>
        {entries.map((entry) => (
          <li
            key={entry.key}
            className={[highlightKey === entry.key ? 'highlighted' : '', entry.isMine ? 'is-mine' : ''].filter(Boolean).join(' ')}
            onPointerEnter={() => onHover(entry.key)}
            onPointerLeave={() => onHover(null)}
          >
            <span className="map-legend-swatch" style={{ background: entry.color }} />
            <span className="map-legend-name">
              {entry.name} <StateOwnerChip stateId={entry.key} />
              {entry.group ? <small className="muted-text">{entry.group}</small> : null}
            </span>
            <span className="muted-text">{formatMapKm2(entry.km2)}</span>
          </li>
        ))}
      </ul>
      {hasHatch ? (
        <div className="map-legend-hatch">
          <span className="map-legend-swatch hatch" />
          <p>Srafirano uz crvenu isprekidanu ivicu: okupirana teritorija. Boja je drzave koja je drzi, pruge su boja zvanicne drzave. Postaje zvanicna mirom ili krajem rata.</p>
        </div>
      ) : null}
      {hasFog ? (
        <div className="map-legend-hatch">
          <span className="map-legend-swatch map-legend-fog" aria-hidden="true" />
          <p>Magla rata: zatamnjeno je van vidokruga (tvoja teritorija +2 polja, jedinice +3, baze +5, tvoje bitke). Tu ne vidis tudje jedinice, baze ni bitke.</p>
        </div>
      ) : null}
      {hasBattles ? (
        <div className="map-legend-hatch">
          <span className="map-legend-battle" aria-hidden="true">✕</span>
          <p>Bitka: prsten je lijevo u boji napadaca, desno u boji branioca. Klik otvara bitku.</p>
        </div>
      ) : null}
      {hasGuerrilla ? (
        <div className="map-legend-hatch">
          <span className="map-legend-battle" aria-hidden="true" style={{ color: '#ff9f1c' }}>G</span>
          <p>Gerila: oznaka sa isprekidanim narandzastim okvirom i znackom G je gerilska jedinica vlade u egzilu.</p>
        </div>
      ) : null}
    </aside>
  );
}

export default MapLegend;
