import { Chip } from '../ui';

// Prelazni ekran poteza preko cijele igre (REQ-SW-577); klik, Enter ili Esc ga preskacu.
function TurnTransition({ transition, onDismiss }) {
  if (!transition) return null;
  return (
    <div className="gs-turn-transition" role="dialog" aria-modal="true" aria-label={`${transition.title} ${transition.subtitle}`} onClick={onDismiss}>
      <div className="gs-turn-transition-card">
        <span className="ui-eyebrow">Novi potez</span>
        <h2>{transition.title}<span> · {transition.subtitle}</span></h2>
        <ul>
          {transition.changes.map((change) => (
            <li key={`${change.label}-${change.value}`}>
              <span>{change.label}</span>
              <Chip tone={change.tone}>{change.value}</Chip>
            </li>
          ))}
        </ul>
        <small>Enter / Esc · nastavi</small>
      </div>
    </div>
  );
}

export default TurnTransition;
