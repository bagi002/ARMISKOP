import UnCategoryAmountGrid from './UnCategoryAmountGrid';
import UnCategorySelectGrid from './UnCategorySelectGrid';
import { unRuleTypeCatalog } from '../utils/simulationUnUi';

// Parametri jednog trajnog pravila: bez parametara, kategorije, iznos ili iznos po kategoriji.
function UnClauseEditor({ ruleType, value, onChange }) {
  const definition = unRuleTypeCatalog[ruleType];

  if (definition.editor === 'toggle') {
    return null;
  }

  if (definition.editor === 'categories') {
    return <UnCategorySelectGrid selectedCategories={value} onChange={onChange} />;
  }

  if (definition.editor === 'categoryAmounts') {
    return <UnCategoryAmountGrid definition={definition} amountByCategory={value} onChange={onChange} />;
  }

  return (
    <label className="un-amount-field">
      <span>Vrijednost{definition.unit ? ` (${definition.unit})` : ''}</span>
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

export default UnClauseEditor;
