const scopeOptions = [
  {
    key: 'partial',
    title: 'Delimicni sporazum',
    detail: 'Iz rata izlaze samo izabrani ucesnici. Rat se nastavlja ako obe strane i dalje imaju snage.'
  },
  {
    key: 'comprehensive',
    title: 'Sveobuhvatni sporazum',
    detail: 'Svi aktivni ucesnici izlaze i rat se odmah zavrsava mirom.'
  },
  {
    key: 'ceasefire',
    title: 'Privremeni prekid vatre',
    detail: 'Rat ostaje aktivan, nove bitke su blokirane, a postojeci frontovi zamrznuti do isteka.'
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
