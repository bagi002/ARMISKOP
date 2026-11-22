import { resolveGameMode } from '../../utils/gameModeUi';
import { summarizeControl } from '../../utils/newGameWizardUi';
import { GameButton } from '../ui';
import { START_YEAR_MAX, START_YEAR_MIN } from '../../../../shared/game/index.js';

// Korak 4: brifing i potvrda (REQ-SW-579): ime partije (podrazumijevano ime mape), godina i ko vodi sta.
function WizardBriefingStep({ wizard, actions }) {
  return (
    <div className="ng-briefing">
      <div className="ng-briefing-form">
        <label>
          <span className="ui-eyebrow">Ime partije</span>
          <input type="text" value={wizard.name} maxLength={120} onChange={(event) => actions.setName(event.target.value)} />
        </label>
        <label>
          <span className="ui-eyebrow">Pocetna godina</span>
          <input type="number" min={START_YEAR_MIN} max={START_YEAR_MAX} value={wizard.startYear} onChange={(event) => actions.setStartYear(event.target.value)} />
        </label>
        <GameButton variant="primary" shortcut="Enter" onClick={actions.next} disabled={wizard.isSaving}>
          {wizard.isSaving ? 'Kreiranje...' : 'Kreiraj partiju'}
        </GameButton>
      </div>
      <aside className="mm-briefing ng-briefing-summary" aria-label="Sazetak">
        <span className="mm-briefing-eyebrow">{resolveGameMode(wizard.mode).title} · {wizard.template.name}</span>
        <h3>{wizard.name || wizard.template.name}</h3>
        <ul>
          {summarizeControl(wizard).map((row) => (
            <li key={row.name}><span>{row.name}</span><strong>{row.owner}</strong></li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

export default WizardBriefingStep;
