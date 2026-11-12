const creationSteps = [
  { key: 'details', label: 'Podaci i drzave' },
  { key: 'map', label: 'Raspored drzava na mapi' },
  { key: 'cities', label: 'Gradovi' },
  { key: 'decor', label: 'Detalji mape' },
  { key: 'preview', label: 'Pregled' }
];

function CreationStepper({ activeIndex, onSelect, maxReachableIndex }) {
  return (
    <ol className="creation-stepper" aria-label="Koraci kreiranja">
      {creationSteps.map((step, index) => (
        <li key={step.key} className={`${index === activeIndex ? 'active' : ''} ${index < activeIndex ? 'done' : ''}`}>
          <button type="button" onClick={() => onSelect(index)} disabled={index > maxReachableIndex}>
            <span className="creation-step-number">{index + 1}</span>
            {step.label}
          </button>
        </li>
      ))}
    </ol>
  );
}

export default CreationStepper;
