import { categoryOptions } from '../utils/simulationUnUi';

function UnCategorySelectGrid({ selectedCategories, onChange }) {
  const selected = selectedCategories ?? [];

  return (
    <div className="un-category-grid">
      {categoryOptions.map((categoryOption) => {
        const isSelected = selected.includes(categoryOption.value);

        return (
          <label key={categoryOption.value} className={`un-category-pill${isSelected ? ' is-selected' : ''}`}>
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, categoryOption.value]
                    : selected.filter((selectedValue) => selectedValue !== categoryOption.value)
                )
              }
            />
            <span>{categoryOption.label}</span>
          </label>
        );
      })}
    </div>
  );
}

export default UnCategorySelectGrid;
