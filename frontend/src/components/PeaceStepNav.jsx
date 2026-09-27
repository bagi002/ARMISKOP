const PEACE_STEPS = [
  { key: 'basics', label: 'Osnovno' },
  { key: 'parties', label: 'Strane' },
  { key: 'territory', label: 'Teritorija' },
  { key: 'clauses', label: 'Odredbe' },
  { key: 'review', label: 'Pregled' }
];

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
