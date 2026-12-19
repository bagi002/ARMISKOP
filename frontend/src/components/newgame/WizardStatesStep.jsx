import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { listControlOptions, listPlayableSlots } from '../../utils/newGameWizardUi';
import { fieldElementId } from '../../utils/newGameWizardState';
import WizardPlayersEditor from './WizardPlayersEditor';
import WizardStateCard from './WizardStateCard';

// Korak 3 "Države" (REQ-SW-579, REQ-SW-612, REQ-SW-961): samostalna igra bira jednu državu, mrežna igra
// uređuje igrače i dodjeljuje im države. Poruka o poništenom izboru (promjena scenarija) stoji iznad kartica.
function WizardStatesStep({ wizard, actions }) {
  const capabilities = resolveModeCapabilities(wizard.mode);
  const options = listControlOptions(wizard.mode, wizard.players);
  const isSingle = capabilities.maxStatesPerPlayer === 1 && capabilities.maxPlayers === 1;
  const slots = listPlayableSlots(wizard.template);
  const scenario = wizard.template?.scenario;
  const nationalityOf = (name) => scenario?.nationalities?.find((entry) => entry.id === scenario.stateNationalities?.[name])?.name;

  return (
    <div className="ng-states">
      {wizard.notice ? <p className="ng-notice" role="status">{wizard.notice}</p> : null}
      {capabilities.usesSeats && !isSingle ? (
        <WizardPlayersEditor mode={wizard.mode} players={wizard.players} error={wizard.error} errorField={wizard.errorField}
          onAdd={actions.addPlayer} onRemove={actions.removePlayer} onChange={actions.changePlayer} />
      ) : null}
      <section className="ng-state-section" aria-labelledby="ng-states-title">
        <header className="ng-section-head">
          <h3 id="ng-states-title" className="ng-section-title">{isSingle ? 'Države scenarija' : 'Dodjela država'}</h3>
          <p className="ng-hint">
            {isSingle
              ? 'Izaberi konfederaciju, jednu njenu republiku ili drugu državu. Jednom u partiji možeš sa konfederacije preći na republiku.'
              : 'Svaki igrač vodi bar jednu državu; ostale države vode njihove vlade.'}
          </p>
        </header>
        <ul id={fieldElementId('states')} className="ng-state-cards">
          {slots.map((slot) => (
            <WizardStateCard key={slot.key} slot={slot} value={wizard.control?.[slot.key]} options={options} isSingle={isSingle}
              nationality={nationalityOf(slot.name)} onChange={actions.setControl} />
          ))}
        </ul>
      </section>
    </div>
  );
}

export default WizardStatesStep;
