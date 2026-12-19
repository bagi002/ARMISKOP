import { useRef } from 'react';
import { buildToolRail, moveToolFocus } from '../../utils/mapEditorUi';
import AlertMark from '../ui/AlertMark';

// Lijeva alatna traka editora (REQ-SW-585, REQ-SW-1060): koraci po grupama (slojevi mape, scenario, provjera).
// Tab ulazi na izabrani korak, strelice/Home/End pomjeraju fokus, Enter ili razmak otvara korak.
// Dok države nisu ispravne ostali koraci su zaključani, a razlog piše ispod trake.
function MapEditorToolRail({ stepKey, onSelect, lockedReason }) {
  const buttons = useRef({});
  const groups = buildToolRail(stepKey, lockedReason);

  const onKeyDown = (event) => {
    const current = event.target.dataset?.step;
    const next = current ? moveToolFocus(current, event.key, lockedReason) : null;
    if (!next) return;
    event.preventDefault();
    buttons.current[next]?.focus();
  };

  return (
    <nav className="me-tools" aria-label="Alati editora" onKeyDown={onKeyDown}>
      {groups.map((group) => (
        <div key={group.key} className="me-tool-group" role="group" aria-labelledby={`me-tools-${group.key}`}>
          <h2 id={`me-tools-${group.key}`} className="me-tool-group-title">{group.label}</h2>
          {group.steps.map((step) => (
            <button key={step.key} ref={(node) => { buttons.current[step.key] = node; }} type="button" data-step={step.key}
              className={`me-tool${step.isActive ? ' is-active' : ''}${step.isLocked ? ' is-locked' : ''}`}
              tabIndex={step.isActive ? 0 : -1} onClick={() => onSelect(step.key)} disabled={step.isLocked}
              title={step.isLocked ? lockedReason : step.hint} aria-current={step.isActive ? 'step' : undefined}
              aria-describedby={step.isLocked ? 'me-tools-locked' : undefined}>
              <span className="me-tool-index" aria-hidden="true">{step.number}</span>
              <span className="me-tool-label">{step.label}</span>
            </button>
          ))}
        </div>
      ))}
      {lockedReason ? (
        <p id="me-tools-locked" className="me-tools-locked"><AlertMark /><span>Ostali koraci se otvaraju kad države budu ispravne. {lockedReason}</span></p>
      ) : null}
    </nav>
  );
}

export default MapEditorToolRail;
