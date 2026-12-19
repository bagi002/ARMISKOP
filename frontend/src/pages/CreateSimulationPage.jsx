import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import MenuBackdrop from '../components/home/MenuBackdrop';
import WizardBriefingStep from '../components/newgame/WizardBriefingStep';
import WizardMapStep from '../components/newgame/WizardMapStep';
import GameModePicker from '../components/home/GameModePicker';
import WizardStatesStep from '../components/newgame/WizardStatesStep';
import useNewGameWizard from '../hooks/useNewGameWizard';
import { GameButton, LoadingState } from '../components/ui';
import { resolveCreationModeFromQuery } from '../utils/gameModeUi';
import { WIZARD_STEPS, formatStepLabel } from '../utils/newGameWizardUi';

const FIELD_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A']);
const STEP_TITLES = Object.freeze({ mode: 'Izaberi mod', map: 'Izaberi mapu', states: 'Ko vodi koju drzavu', briefing: 'Brifing' });

// Nova igra kao niz ekrana glavnog menija (REQ-SW-579): Mod -> Mapa -> Drzave -> Brifing.
// ?map=<id> (REQ-SW-605) unaprijed bira mapu i preskace korak mape.
// Esc = korak nazad (sa prvog koraka u glavni meni), Enter = dalje; generator i dekor ovdje ne postoje.
function CreateSimulationPage() {
  const [params] = useSearchParams();
  const queryMode = params.get('mode');
  const mapId = params.get('map') || null;
  return <CreationWizard key={JSON.stringify([queryMode, mapId])} queryMode={queryMode} mapId={mapId} />;
}

function CreationWizard({ queryMode, mapId }) {
  const initialMode = resolveCreationModeFromQuery(queryMode);
  const actions = useNewGameWizard(initialMode, { mapId });
  const { wizard } = actions;
  const step = WIZARD_STEPS[wizard.stepIndex];
  const usesMenuKeys = step.key === 'mode' || step.key === 'map';

  useEffect(() => {
    if (usesMenuKeys) return undefined;
    const onKey = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        actions.back();
      } else if (event.key === 'Enter' && !FIELD_TAGS.has(document.activeElement?.tagName)) {
        event.preventDefault();
        actions.next();
      }
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [actions, usesMenuKeys]);

  return (
    <div className="mm-root ng-root">
      <MenuBackdrop />
      <div className="ng-layout">
        <header className="mm-screen-head ng-head">
          <button type="button" className="mm-back" onClick={actions.back}>‹ {wizard.stepIndex === 0 ? 'Glavni meni' : 'Nazad'}</button>
          <span className="ng-step-label">{formatStepLabel(wizard.stepIndex)}</span>
          <h2>{STEP_TITLES[step.key]}</h2>
          <ol className="ng-step-track" aria-label="Koraci">
            {WIZARD_STEPS.map((entry, index) => {
              const isDone = index < wizard.stepIndex || (wizard.mapLocked && entry.key === 'map' && wizard.template);
              return (
                <li key={entry.key} className={index === wizard.stepIndex ? 'is-current' : isDone ? 'is-done' : ''}>{entry.label}</li>
              );
            })}
          </ol>
          {wizard.mapLocked && wizard.template ? (
            <p className="muted-text ng-map-preset">Mapa: {wizard.template.name}</p>
          ) : null}
        </header>
        {wizard.error ? <p className="form-message error ng-error" role="alert">{wizard.error}</p> : null}
        {step.key === 'mode' && queryMode !== null && !initialMode && !wizard.mode ? (
          <p className="ng-map-preset" role="status">Traženi mod nije dostupan za novu igru. Izaberi Single player ili Multiplayer.</p>
        ) : null}
        {step.key === 'mode' ? <GameModePicker mode={wizard.mode} onChoose={(mode) => actions.setMode(mode, { advance: true })} onBack={actions.back} /> : null}
        {step.key === 'map' ? <WizardMapStep selectedId={wizard.template?.id} onChoose={(mapId) => actions.selectMap(mapId, { advance: true })} onBack={actions.back} /> : null}
        {step.key === 'states' ? (
          wizard.template ? <WizardStatesStep wizard={wizard} actions={actions} /> : <LoadingState message="Ucitavanje mape..." />
        ) : null}
        {step.key === 'briefing' ? <WizardBriefingStep wizard={wizard} actions={actions} /> : null}
        {step.key === 'states' && wizard.template ? <div className="ng-actions"><GameButton variant="primary" shortcut="Enter" onClick={actions.next}>Dalje</GameButton></div> : null}
      </div>
      <footer className="mm-footer">
        <span>Nova igra</span>
        <span className="mm-hints">{usesMenuKeys ? '↑ ↓ izbor · Enter dalje · Esc nazad' : 'Enter dalje · Esc nazad'}</span>
      </footer>
    </div>
  );
}

export default CreateSimulationPage;
