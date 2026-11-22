import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { listControlOptions, listPlayableSlots } from '../../utils/newGameWizardUi';
import WizardPlayersEditor from './WizardPlayersEditor';

// Korak 3: ko vodi koju drzavu / KF / republiku (REQ-SW-579, REQ-SW-612).
function WizardStatesStep({ wizard, actions }) {
  const capabilities = resolveModeCapabilities(wizard.mode);
  const options = listControlOptions(wizard.mode, wizard.players);
  const isSingle = capabilities.maxStatesPerPlayer === 1 && capabilities.maxPlayers === 1;
  const slots = listPlayableSlots(wizard.template);
  const scenario = wizard.template?.scenario;
  const nationalityOf = (name) => scenario?.nationalities?.find((entry) => entry.id === scenario.stateNationalities?.[name])?.name;

  return (
    <div className="ng-states">
      {capabilities.usesSeats && !isSingle ? (
        <WizardPlayersEditor mode={wizard.mode} players={wizard.players} onAdd={actions.addPlayer} onRemove={actions.removePlayer} onChange={actions.changePlayer} />
      ) : null}
      {isSingle ? (
        <p className="ng-hint">Izaberi konfederaciju ili jednu republiku (ostale vodi AI), ili drugu drzavu. Jednom u partiji mozes sa konfederacije preci na AI republiku.</p>
      ) : null}
      <ul className="ng-state-cards">
        {slots.map((slot) => {
          const value = wizard.control?.[slot.key];
          const owner = options.find((option) => option.value === value);
          const mine = isSingle && value === 0;
          return (
            <li
              key={slot.key}
              className={`ng-state-card${mine ? ' is-selected' : ''}${slot.kind === 'member' ? ' is-member' : ''}`}
              style={{ '--ng-state-color': slot.color ?? '#6b7a6f', '--ng-owner-color': owner?.color ?? 'transparent' }}
            >
              <div className="ng-state-head">
                <strong>{slot.label}</strong>
                <span>
                  {Math.round((Number(slot.territoryKm2) || 0) / 1000).toLocaleString('sr-RS')} hilj. km²
                  · {Math.round(Number(slot.startingBudgetEur || 0) / 1000).toLocaleString('sr-RS')} hilj. EUR
                  {slot.kind === 'confederation' ? ` · konfederacija (${slot.memberCount})` : ''}
                  {slot.kind === 'member' ? ` · republika · ${slot.confederationName}` : ''}
                  {nationalityOf(slot.name) ? ` · ${nationalityOf(slot.name)}` : ''}
                </span>
                {slot.hint && mine ? <em className="ng-slot-hint">{slot.hint}</em> : null}
              </div>
              {isSingle ? (
                <button type="button" className="ng-state-pick" aria-pressed={mine} onClick={() => actions.setControl(slot.key, 0)}>
                  {mine ? '✓ Moja drzava' : 'Izaberi'}
                </button>
              ) : (
                <select
                  aria-label={`Ko vodi ${slot.label}`}
                  value={String(value)}
                  onChange={(event) => {
                    const raw = event.target.value;
                    actions.setControl(slot.key, /^\d+$/.test(raw) ? Number(raw) : raw);
                  }}
                >
                  {options.map((option) => <option key={String(option.value)} value={String(option.value)}>{option.label}</option>)}
                </select>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default WizardStatesStep;
