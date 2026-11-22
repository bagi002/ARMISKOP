import { MAP_EDITOR_STEPS } from '../../utils/mapDraftUi';

// Lijeva traka alata (REQ-SW-585): koraci editora; raspored i dalje traze ispravne drzave.
function MapEditorToolRail({ stepKey, onSelect, lockedReason }) {
  return (
    <nav className="me-tools" aria-label="Alati editora">
      {MAP_EDITOR_STEPS.map((step, index) => {
        const locked = index > 0 && Boolean(lockedReason);
        return (
          <button key={step.key} type="button" className={`me-tool${step.key === stepKey ? ' is-active' : ''}`}
            onClick={() => onSelect(step.key)} disabled={locked} title={locked ? lockedReason : step.hint}
            aria-current={step.key === stepKey ? 'step' : undefined}>
            <span className="me-tool-index">{index + 1}</span>
            <span className="me-tool-label">{step.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default MapEditorToolRail;
