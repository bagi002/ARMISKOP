const scopeOptions = [
  {
    key: 'partial',
    title: 'Djelimični sporazum',
    detail: 'Iz rata izlaze samo izabrani učesnici. Rat se nastavlja ako obje strane i dalje imaju snage.'
  },
  {
    key: 'comprehensive',
    title: 'Sveobuhvatni sporazum',
    detail: 'Svi aktivni učesnici izlaze i rat se odmah završava mirom.'
  },
  {
    key: 'ceasefire',
    title: 'Privremeni prekid vatre',
    detail: 'Rat ostaje aktivan, nove bitke su blokirane, a postojeći frontovi zamrznuti do isteka.'
  }
];

function PeaceScopeOptions({ scope, isBusy, onSelect, secession = false }) {
  return (
    <div className="peace-scope-options" role="radiogroup" aria-label="Obim sporazuma">
      {scopeOptions.filter((option) => !secession || option.key !== 'partial').map((option) => (
        <button
          key={option.key}
          type="button"
          role="radio"
          aria-checked={scope === option.key}
          className={`peace-scope-option ${scope === option.key ? 'active' : ''}`}
          onClick={() => onSelect(option.key)}
          disabled={isBusy}
        >
          <strong>{option.title}</strong>
          <span>{option.detail}</span>
        </button>
      ))}
    </div>
  );
}

export default PeaceScopeOptions;
