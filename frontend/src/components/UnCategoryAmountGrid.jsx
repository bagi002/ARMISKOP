import { categoryOptions } from '../utils/simulationUnUi';

// Maksimalna kolicina se unosi zasebno za svaku kategoriju naoruzanja: prazno
// polje znaci da ta kategorija nije ogranicena ovom rezolucijom.
function UnCategoryAmountGrid({ definition, amountByCategory, onChange }) {
  const amounts = amountByCategory ?? {};

  const updateCategoryAmount = (category, value) => {
    const nextAmounts = { ...amounts };

    if (value === '') {
      delete nextAmounts[category];
    } else {
      nextAmounts[category] = value;
    }

    onChange(nextAmounts);
  };

  return (
    <div className="un-category-amount-grid">
      {categoryOptions.map((categoryOption) => {
        const value = amounts[categoryOption.value] ?? '';

        return (
          <label key={categoryOption.value} className={`un-category-amount${value === '' ? '' : ' is-set'}`}>
            <span>{categoryOption.label}</span>
            <input
              type="number"
              min={definition.minAmount ?? 0}
              step={definition.step ?? '1'}
              value={value}
              placeholder="bez limita"
              onChange={(event) => updateCategoryAmount(categoryOption.value, event.target.value)}
            />
          </label>
        );
      })}
    </div>
  );
}

export default UnCategoryAmountGrid;
