function BattleWizardSteps({ steps, currentStep, onSelect }) {
  return (
    <ol className="battle-wizard-steps">
      {steps.map((step, index) => {
        const stepNumber = index + 1;
        const state = stepNumber === currentStep ? 'current' : stepNumber < currentStep ? 'done' : 'upcoming';

        return (
          <li key={step.key} className={`battle-wizard-step ${state}`}>
            <button type="button" onClick={() => onSelect(stepNumber)} disabled={stepNumber > currentStep}>
              <span className="battle-wizard-step-number">{stepNumber}</span>
              <span className="battle-wizard-step-label">
                <strong>{step.title}</strong>
                <span>{step.hint}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export default BattleWizardSteps;
