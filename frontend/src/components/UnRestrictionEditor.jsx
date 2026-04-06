import { categoryOptions } from '../utils/simulationUnUi';

function UnRestrictionEditor({ title, draft, onChange }) {
  const selectedCategories = draft.blockedCategories ?? [];

  return (
    <fieldset className="unv2-rule-box">
      <legend>{title}</legend>

      <label className="unv2-inline-check">
        <input
          type="checkbox"
          checked={Boolean(draft.marketPurchaseBan)}
          onChange={(event) => onChange({ ...draft, marketPurchaseBan: event.target.checked })}
        />
        <span>Zabrana kupovine sa marketa</span>
      </label>

      <label>
        UN procenat budzeta (%)
        <input
          type="number"
          min="0"
          max="100"
          step="0.1"
          value={draft.unTaxPercent ?? ''}
          onChange={(event) => onChange({ ...draft, unTaxPercent: event.target.value })}
          placeholder="npr. 8.5"
        />
      </label>

      <div className="unv2-category-grid">
        {categoryOptions.map((categoryOption) => {
          const isSelected = selectedCategories.includes(categoryOption.value);

          return (
            <label key={categoryOption.value} className={`unv2-category-pill${isSelected ? ' selected' : ''}`}>
              <input
                type="checkbox"
                checked={isSelected}
                onChange={(event) => {
                  const nextCategories = event.target.checked
                    ? [...selectedCategories, categoryOption.value]
                    : selectedCategories.filter((categoryValue) => categoryValue !== categoryOption.value);

                  onChange({
                    ...draft,
                    blockedCategories: nextCategories
                  });
                }}
              />
              <span>{categoryOption.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default UnRestrictionEditor;
