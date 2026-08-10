import { formatRoundedCurrency, formatRoundedNumber } from '../utils/displayNumber';
import { marketWeaponCategoryOptions } from '../utils/simulationMarketUi';
import { resolveWeaponListedYearLabel, weaponPurchaseSortOptions } from '../utils/armyWeaponPurchaseCatalogUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';

function ArmyWeaponMarketPicker({
  draft,
  groups,
  selectedCategory,
  sortKey,
  weapons,
  selectedWeaponId,
  onCategoryChange,
  onSortChange,
  onFieldChange
}) {
  return (
    <>
      <div className="form-grid army-modal-grid">
        <label>
          Kategorija
          <select value={selectedCategory} onChange={(event) => onCategoryChange(event.target.value)}>
            {marketWeaponCategoryOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          Sortiranje
          <select value={sortKey} onChange={(event) => onSortChange(event.target.value)}>
            {weaponPurchaseSortOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label>
          Naoruzanje sa marketa
          <select value={draft.marketWeaponId} onChange={(event) => onFieldChange('marketWeaponId', event.target.value)}>
            <option value="">{weapons.length > 0 ? 'Izaberi naoruzanje' : 'Nema stavki za izbor'}</option>
            {weapons.map((weapon) => <option key={weapon.id} value={weapon.id}>{weapon.name}</option>)}
          </select>
        </label>
        <label>
          Grupa/Jedinica
          <select value={draft.groupId ?? ''} onChange={(event) => onFieldChange('groupId', event.target.value)}>
            <option value="">Izaberi grupu</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {resolveArmyGroupDisplayName(group)} {group.type === 'holding' ? '(holding)' : '(jedinica)'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kolicina
          <input
            type="number"
            min={1}
            step={1}
            value={draft.quantity}
            onChange={(event) => onFieldChange('quantity', event.target.value)}
          />
        </label>
      </div>

      {weapons.length === 0 ? (
        <p className="muted-text">Za izabranu kategoriju trenutno nema dostupnog naoruzanja na marketu.</p>
      ) : (
        <div className="army-weapon-filter-results">
          <p className="muted-text army-weapon-filter-meta">
            Rezultati filtera: <strong>{weapons.length.toLocaleString('sr-RS')}</strong>
          </p>
          <div className="armies-table-wrap">
            <table className="armies-table army-filter-weapons-table">
              <thead>
                <tr>
                  <th scope="col">Naziv</th>
                  <th scope="col">CENA</th>
                  <th scope="col">ATK</th>
                  <th scope="col">DEF</th>
                  <th scope="col">HELTH</th>
                  <th scope="col">Godina</th>
                  <th scope="col">Akcija</th>
                </tr>
              </thead>
              <tbody>
                {weapons.map((weapon) => {
                  const isSelected = Number(weapon.id) === selectedWeaponId;

                  return (
                    <tr key={`filtered-market-weapon-${weapon.id}`} className={isSelected ? 'army-filter-weapon-selected' : ''}>
                      <td><strong>{weapon.name}</strong></td>
                      <td>{formatRoundedCurrency(weapon.price)}</td>
                      <td>{formatRoundedNumber(weapon.attack)}</td>
                      <td>{formatRoundedNumber(weapon.defense)}</td>
                      <td>{formatRoundedNumber(weapon.health)}</td>
                      <td>{resolveWeaponListedYearLabel(weapon)}</td>
                      <td>
                        <button
                          type="button"
                          className={isSelected ? 'button secondary' : 'button ghost'}
                          onClick={() => onFieldChange('marketWeaponId', String(weapon.id))}
                        >
                          {isSelected ? 'Izabrano' : 'Izaberi'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

export default ArmyWeaponMarketPicker;
