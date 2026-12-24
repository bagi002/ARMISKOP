import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StyleScope } from '../components/komanda';
import useUiModule from '../hooks/useUiModule';
import MenuBackdrop from '../components/home/MenuBackdrop';
import WizardBriefingStep from '../components/newgame/WizardBriefingStep';
import WizardMapStep from '../components/newgame/WizardMapStep';
import WizardStateDesk from '../components/newgame/WizardStateDesk';
import GameModePicker from '../components/home/GameModePicker';
import LobbyJoinPanel from '../components/multiplayer/LobbyJoinPanel';
import WizardStatesStep from '../components/newgame/WizardStatesStep';
import useFieldFocus from '../hooks/useFieldFocus';
import useNewGameWizard from '../hooks/useNewGameWizard';
import { GameButton, LoadingState } from '../components/ui';
import { describeQueryModeNotice, resolveCreationModeFromQuery } from '../utils/gameModeUi';
import { WIZARD_STEPS, formatStepLabel } from '../utils/newGameWizardUi';
import { isInlineField } from '../utils/newGameWizardState';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';

const FIELD_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A']);
const STEP_TITLES = Object.freeze({ mode: 'Izaberi način igre', map: 'Izaberi scenarij', briefing: 'Pregled i potvrda' });

function resolveStepTitle(stepKey, mode) {
  if (stepKey !== 'states') return STEP_TITLES[stepKey];
  return resolveModeCapabilities(mode).maxPlayers === 1 ? 'Izaberi državu koju ćeš voditi' : 'Dodijeli države igračima';
}

// Nova igra kao niz ekrana glavnog menija (REQ-SW-579, REQ-SW-961): Način igre -> Scenarij -> Države -> Pregled.
// ?map=<id> (REQ-SW-605) unaprijed bira scenarij i preskače njegov korak; ?mode= preskače izbor načina igre samo
// za samostalnu ili mrežnu igru, a pauziran ili nepoznat mod otvara izbor uz poruku (nikad tihi GM).
// Esc = korak nazad (sa prvog koraka u glavni meni), Enter = dalje; generator i dekor ovdje ne postoje.
function CreateSimulationPage() {
  const [params] = useSearchParams();
  const queryMode = params.get('mode') || null;
  const mapId = params.get('map') || null;
  return <CreationWizard key={JSON.stringify([queryMode, mapId])} queryMode={queryMode} mapId={mapId} />;
}

function CreationWizard({ queryMode, mapId }) {
  const desk = useUiModule('entry');
  const initialMode = resolveCreationModeFromQuery(queryMode);
  const actions = useNewGameWizard(initialMode, { mapId });
  const { wizard } = actions;
  const step = WIZARD_STEPS[wizard.stepIndex];
  const usesMenuKeys = step.key === 'mode' || step.key === 'map';
  const queryNotice = step.key === 'mode' && !wizard.mode ? describeQueryModeNotice(queryMode) : '';
  const onlyChoiceRef = useRef(true);
  const leadsOneState = desk && step.key === 'states' && resolveModeCapabilities(wizard.mode).maxPlayers === 1;
  useFieldFocus(wizard.focusRequest);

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
    <StyleScope active={desk} className={`mm-root ng-root${desk ? ' ks-entry-wizard' : ''}`}>
      {!desk ? <MenuBackdrop /> : null}
      <div className="ng-layout">
        <header className="mm-screen-head ng-head">
          <button type="button" className="mm-back" onClick={actions.back} disabled={wizard.isSaving}
            title={wizard.isSaving ? 'Partija se kreira; povratak nije moguć dok se ne završi.' : undefined}>‹ {wizard.stepIndex === 0 ? 'Glavni meni' : 'Nazad'}</button>
          {!desk ? <span className="ng-step-label">{formatStepLabel(wizard.stepIndex)}</span> : null}
          {desk ? <h1>{resolveStepTitle(step.key, wizard.mode)}</h1> : <h2>{resolveStepTitle(step.key, wizard.mode)}</h2>}
          <ol className="ng-step-track" aria-label="Koraci">
            {WIZARD_STEPS.map((entry, index) => {
              const isDone = index < wizard.stepIndex || (wizard.mapLocked && entry.key === 'map' && wizard.template);
              return (
                <li key={entry.key} aria-current={index === wizard.stepIndex ? 'step' : undefined} className={index === wizard.stepIndex ? 'is-current' : isDone ? 'is-done' : ''}>{entry.label}</li>
              );
            })}
          </ol>
          {wizard.template && (wizard.mapLocked || leadsOneState) ? (
            <p className="ng-map-preset">{wizard.mapLocked ? 'Scenarij iz kataloga' : 'Scenarij'}: <strong>{wizard.template.name}</strong></p>
          ) : null}
        </header>
        {wizard.mode === 'multiplayer' ? <LobbyJoinPanel /> : null}
        {wizard.error && !isInlineField(wizard.errorField) ? <p className="form-message error ng-error" role="alert">{wizard.error}</p> : null}
        {queryNotice ? <p className="ng-notice" role="status">{queryNotice}</p> : null}
        {desk ? (
          <div className={`ks-wizard-work is-${step.key}`}><WizardStep step={step} wizard={wizard} actions={actions} onlyChoiceRef={onlyChoiceRef} leadsOneState={leadsOneState} /></div>
        ) : <WizardStep step={step} wizard={wizard} actions={actions} onlyChoiceRef={onlyChoiceRef} />}
        {step.key === 'states' && wizard.template && !leadsOneState ? <div className="ng-actions"><GameButton variant="primary" shortcut="Enter" onClick={actions.next}>Dalje</GameButton></div> : null}
      </div>
      <footer className="mm-footer">
        <span>Nova igra</span>
        <span className="mm-hints">{usesMenuKeys ? '↑ ↓ izbor · Enter dalje · Esc nazad' : 'Enter dalje · Esc nazad'}</span>
      </footer>
    </StyleScope>
  );
}

function WizardStep({ step, wizard, actions, onlyChoiceRef, leadsOneState = false }) {
  const StatesStep = leadsOneState ? WizardStateDesk : WizardStatesStep;
  return (
    <>
      {step.key === 'mode' ? <GameModePicker mode={wizard.mode} onChoose={(mode) => actions.setMode(mode, { advance: true })} onBack={actions.back} /> : null}
      {step.key === 'map' ? <WizardMapStep selectedId={wizard.template?.id} openingId={wizard.openingId} onlyChoiceRef={onlyChoiceRef} onChoose={(mapId) => actions.selectMap(mapId, { advance: true })} onBack={actions.back} /> : null}
      {step.key === 'states' ? (
        wizard.template ? <StatesStep wizard={wizard} actions={actions} /> : <LoadingState message="Učitavanje scenarija…" />
      ) : null}
      {step.key === 'briefing' ? <WizardBriefingStep wizard={wizard} actions={actions} /> : null}
    </>
  );
}

export default CreateSimulationPage;
