import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { GameButton } from '../ui';

// Igraci partije sa sjedistima: ime i boja; broj po sposobnosti moda (SP 1, MP i GM multiplayer 2-8).
function WizardPlayersEditor({ mode, players, onAdd, onRemove, onChange }) {
  const { minPlayers, maxPlayers } = resolveModeCapabilities(mode);
  return (
    <section className="ng-players" aria-label="Igraci">
      <header className="ng-section-head">
        <span className="ui-eyebrow">Igraci {players.length}/{maxPlayers}</span>
        {players.length < maxPlayers ? <GameButton size="small" onClick={onAdd}>+ Igrac</GameButton> : null}
      </header>
      <ul>
        {players.map((player, index) => (
          <li key={index} className="ng-player">
            <input type="color" value={player.color} aria-label={`Boja igraca ${index + 1}`} onChange={(event) => onChange(index, 'color', event.target.value)} />
            <input type="text" value={player.name} maxLength={40} aria-label={`Ime igraca ${index + 1}`} onChange={(event) => onChange(index, 'name', event.target.value)} />
            {players.length > minPlayers ? <GameButton size="small" variant="ghost" onClick={() => onRemove(index)} aria-label={`Ukloni igraca ${index + 1}`}>✕</GameButton> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default WizardPlayersEditor;
