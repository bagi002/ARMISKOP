import { useId } from 'react';
import { useUiStyle } from '../../context/UiStyleContext';
import useTurnDialogFocus from '../../hooks/useTurnDialogFocus';
import { Chip, GameButton } from '../ui';

function TurnTransitionDialog({ transition, isHeld, onDismiss }) {
  const dialogRef = useTurnDialogFocus();
  const id = useId();
  return (
    <div ref={dialogRef} className="gs-turn-transition" data-ui-style={useUiStyle() ?? undefined} role="dialog" aria-modal="true" data-turn-dialog="" tabIndex={-1}
      aria-labelledby={`${id}-title`} aria-describedby={`${id}-changes`} onClick={onDismiss}>
      <div className="gs-turn-transition-card">
        <span className="ui-eyebrow">Novi potez</span>
        <h2 id={`${id}-title`}>{transition.title}<span> · {transition.subtitle}</span></h2>
        <ul id={`${id}-changes`}>
          {transition.changes.map((change) => (
            <li key={`${change.label}-${change.value}`}>
              <span>{change.label}</span>
              <Chip tone={change.tone}>{change.value}</Chip>
            </li>
          ))}
        </ul>
        <div className="gs-turn-transition-foot">
          <small>{isHeld ? 'Sažetak ostaje otvoren dok ne nastaviš.' : 'Zatvara se samo. Tab ga zadržava, Esc nastavlja.'}</small>
          <GameButton variant="primary" shortcut="Enter" onClick={onDismiss} data-autofocus="">Nastavi</GameButton>
        </div>
      </div>
    </div>
  );
}

// Prelazni ekran poteza preko cijele igre (REQ-SW-577, REQ-SW-1190): "Nastavi", Enter, Esc ili klik ga zatvaraju.
function TurnTransition({ transition, isHeld = false, onDismiss }) {
  return transition ? <TurnTransitionDialog transition={transition} isHeld={isHeld} onDismiss={onDismiss} /> : null;
}

export default TurnTransition;
