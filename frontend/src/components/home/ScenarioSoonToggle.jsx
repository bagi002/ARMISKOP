// Sklopljen red za scenarije sa statusom "Uskoro" na dnu spiska (REQ-SW-1402, #936).
function ScenarioSoonToggle({ count, isOpen, onToggle }) {
  if (!count) return null;
  const label = isOpen ? 'Sakrij' : 'Prikaži';
  return (
    <button type="button" className="mm-library-soon-toggle" aria-expanded={isOpen} onClick={onToggle}>
      <span className="mm-library-soon-label">Uskoro ({count})</span>
      <span className="mm-library-soon-action">{label}</span>
    </button>
  );
}

export default ScenarioSoonToggle;
