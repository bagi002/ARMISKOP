import { PEACE_STEPS } from '../utils/peaceWizardUi';

// Koraci mirovnog sporazuma kao traka koraka nove igre (REQ-SW-138, REQ-SW-590): tekuci zlatno, zavrseni sa ✓.
function PeaceStepNav({ activeStep, completion, onSelect, isBusy }) {
  return (
    <nav className="peace-step-nav" aria-label="Koraci sporazuma">
      {PEACE_STEPS.map((step, index) => (
        <button
          key={step.key}
          type="button"
          className={`peace-step-tab ${activeStep === step.key ? 'active' : ''} ${completion[step.key] ? 'done' : ''}`}
          aria-current={activeStep === step.key ? 'step' : undefined}
          onClick={() => onSelect(step.key)}
          disabled={isBusy}
        >
          <span className="peace-step-index">{completion[step.key] ? '✓' : index + 1}</span>
          {step.label}
        </button>
      ))}
    </nav>
  );
}

export { PEACE_STEPS };
export default PeaceStepNav;
