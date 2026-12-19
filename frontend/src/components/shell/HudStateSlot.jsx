import { Link } from 'react-router-dom';
import { TOUR } from '../../tutorial/tutorialTargets';
import HudPopover from './HudPopover';

function SlotText({ slot }) {
  return (
    <span className="gs-slot-text">
      <span className="gs-slot-label">
        {slot.color ? <span className="gs-player-dot" style={{ background: slot.color }} aria-hidden="true" /> : null}
        {slot.label}
      </span>
      <strong title={slot.value}>{slot.value}</strong>
    </span>
  );
}

// Drzava u HUD-u (REQ-SW-953): jedna vodi na "Moju drzavu", vise njih otvara izbor, a bez drzave ostaje jasna poruka.
function HudStateSlot({ slot }) {
  if (slot.kind === 'message') return <div className="gs-hud-state" data-tour={TOUR.hudState}><SlotText slot={slot} /></div>;
  if (slot.kind === 'link') {
    return <Link className="gs-hud-state is-action" to={slot.to} data-tour={TOUR.hudState}><SlotText slot={slot} /></Link>;
  }
  return (
    <HudPopover className="gs-hud-state is-action" title="Države koje vodiš" data-tour={TOUR.hudState} trigger={<SlotText slot={slot} />}>
      {({ close }) => (
        <ul className="gs-popover-list">
          {slot.options.map((option) => (
            <li key={option.id}>
              <Link to={option.to} onClick={close} className={option.isActive ? 'is-active' : undefined} aria-current={option.isActive ? 'true' : undefined}>
                <span className="gs-popover-name">{option.name}</span>
                {option.budget ? <span className="gs-popover-value">{option.budget}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </HudPopover>
  );
}

export default HudStateSlot;
