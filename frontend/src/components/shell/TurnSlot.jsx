import { TOUR } from '../../tutorial/tutorialTargets';
import { blockRepeatedTurnKey } from '../../utils/turnFocusUi';

// Stalno mjesto kontrole poteza, krajnje desno u HUD-u (REQ-SW-953). Prazno mjesto zadrzava sirinu dok se partija ucitava.
function TurnSlot({ error, children }) {
  return (
    <div className="gs-turn" onKeyDown={blockRepeatedTurnKey} data-tour={children ? TOUR.endTurn : undefined}>
      {children}
      {error ? <span className="gs-turn-error" role="alert">{error}</span> : null}
    </div>
  );
}

export default TurnSlot;
