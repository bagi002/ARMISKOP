import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { fieldElementId } from '../../utils/newGameWizardState';
import { FormField, GameButton } from '../ui';

// Igrači partije sa sjedištima (REQ-SW-579, REQ-SW-961): ime i boja; broj po sposobnosti moda (mrežna igra 2–8).
// Greška imena ostaje uz polje igrača (FormField), a neuspjelo "Dalje" fokusira to polje.
function WizardPlayersEditor({ mode, players, error, errorField, onAdd, onRemove, onChange }) {
  const { minPlayers, maxPlayers } = resolveModeCapabilities(mode);
  return (
    <section className="ng-players" aria-labelledby="ng-players-title">
      <header className="ng-section-head">
        <h3 id="ng-players-title" className="ng-section-title">Igrači <span className="ng-count">{players.length}/{maxPlayers}</span></h3>
        {players.length < maxPlayers ? <GameButton size="small" onClick={onAdd}>+ Igrač</GameButton> : null}
      </header>
      <ul>
        {players.map((player, index) => (
          <li key={index} className="ng-player">
            <input type="color" value={player.color} aria-label={`Boja igrača ${index + 1}`} onChange={(event) => onChange(index, 'color', event.target.value)} />
            <FormField label={`Igrač ${index + 1}`} className="ng-player-field" error={errorField === `player-${index}` ? error : ''}>
              <input id={fieldElementId(`player-${index}`)} type="text" value={player.name} maxLength={40} onChange={(event) => onChange(index, 'name', event.target.value)} />
            </FormField>
            {players.length > minPlayers ? <GameButton size="small" variant="ghost" onClick={() => onRemove(index)} aria-label={`Ukloni igrača ${index + 1}`}>✕</GameButton> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default WizardPlayersEditor;
