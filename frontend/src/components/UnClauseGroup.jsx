import UnCategoryAmountGrid from './UnCategoryAmountGrid';
import UnCategorySelectGrid from './UnCategorySelectGrid';
import { unRuleTypeCatalog } from '../utils/simulationUnUi';

function UnClauseEditor({ ruleType, value, onChange }) {
  const definition = unRuleTypeCatalog[ruleType];

  if (definition.editor === 'toggle') {
    return <p className="muted-text">Mera nema dodatnih parametara.</p>;
  }

  if (definition.editor === 'categories') {
    return <UnCategorySelectGrid selectedCategories={value} onChange={onChange} />;
  }

  if (definition.editor === 'categoryAmounts') {
    return <UnCategoryAmountGrid definition={definition} amountByCategory={value} onChange={onChange} />;
  }

  return (
    <label className="un-amount-field">
      <span>Vrednost{definition.unit ? ` (${definition.unit})` : ''}</span>
      <input
        type="number"
        min={definition.minAmount ?? 0}
        max={definition.maxAmount}
        step={definition.step ?? '1'}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function UnClauseGroup({ clauseGroup, clauseState, isDisabled, disabledHint, onToggleType, onValueChange }) {
  return (
    <section className={`un-clause-group${isDisabled ? ' is-disabled' : ''}`}>
      <header className="un-clause-head">
        <h4>{clauseGroup.title}</h4>
        <p className="muted-text">{isDisabled ? disabledHint : clauseGroup.hint}</p>
      </header>

      <div className="un-clause-chips">
        {clauseGroup.types.map((ruleType) => {
          const isEnabled = clauseState.enabled.includes(ruleType);

          return (
            <button
              key={ruleType}
              type="button"
              className={`un-clause-chip${isEnabled ? ' is-enabled' : ''}`}
              disabled={isDisabled}
              aria-pressed={isEnabled}
              onClick={() => onToggleType(ruleType)}
            >
              <span>{unRuleTypeCatalog[ruleType].label}</span>
              <span className="un-clause-chip-mark">{isEnabled ? 'ukloni' : 'dodaj'}</span>
            </button>
          );
        })}
      </div>

      {clauseState.enabled.length > 0 ? (
        <div className="un-clause-editors">
          {clauseState.enabled.map((ruleType) => (
            <article key={ruleType} className="un-clause-editor">
              <header>
                <strong>{unRuleTypeCatalog[ruleType].label}</strong>
                <p className="muted-text">{unRuleTypeCatalog[ruleType].hint}</p>
              </header>
              <UnClauseEditor
                ruleType={ruleType}
                value={clauseState.values[ruleType]}
                onChange={(value) => onValueChange(ruleType, value)}
              />
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default UnClauseGroup;
