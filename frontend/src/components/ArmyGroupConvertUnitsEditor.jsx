import { formatRoundedNumber } from '../utils/displayNumber';
import { formatArmyGroupName } from '../utils/armyGroupNameUi';
import { UNIT_TYPES } from '../../../shared/weapons/unitFormationPolicy.js';

function ArmyGroupConvertUnitsEditor({
  units,
  stacks,
  distributionSummary,
  nameSuggestions = [],
  sourcePersonnel,
  personnelSum,
  isSaving,
  onUnitFieldChange,
  onQuantityChange,
  onAddUnit,
  onRemoveUnit,
  onEvenDistribution,
  onCapacityDistribution
}) {
  const mustKeepOneUnit = (stacks.length > 0 || sourcePersonnel > 0) && units.length <= 1;
  const hasPersonnel = sourcePersonnel > 0;

  return (
    <div className="army-conversion-editor">
      <div className="army-conversion-toolbar">
        <button type="button" className="button ghost" onClick={onAddUnit} disabled={isSaving}>
          Dodaj jedinicu
        </button>
        <button type="button" className="button ghost" onClick={onEvenDistribution} disabled={isSaving || units.length === 0}
          title="Ljudi na jednake dijelove, pa naoruzanje do tablice svake jedinice">
          Ravnomerno rasporedi
        </button>
        <button type="button" className="button ghost" onClick={onCapacityDistribution} disabled={isSaving || units.length === 0}
          title="Zadrzi upisane ljude i tipove; naoruzanje rasporedi do tablice">
          Rasporedi po tablici
        </button>
      </div>

      <div className="army-conversion-units">
        {units.map((unit, unitIndex) => (
          <div className="army-conversion-unit" key={`conversion-unit-${unitIndex}`}>
            <label>
              Naziv nove jedinice #{unitIndex + 1} (prazno = po sablonu)
              <input
                type="text"
                className="army-group-name-input"
                value={unit.name}
                onChange={(event) => onUnitFieldChange(unitIndex, 'name', event.target.value)}
                placeholder={nameSuggestions[unitIndex] || 'Naziv po sablonu'}
                disabled={isSaving}
              />
            </label>
            {hasPersonnel ? (
              <>
                <label>
                  Tip
                  <select value={unit.unitType} onChange={(event) => onUnitFieldChange(unitIndex, 'unitType', event.target.value)} disabled={isSaving}>
                    {UNIT_TYPES.map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}
                  </select>
                </label>
                <label>
                  Ljudi
                  <input type="number" min={0} step={1} value={unit.personnel} onChange={(event) => onUnitFieldChange(unitIndex, 'personnel', event.target.value)} disabled={isSaving} />
                </label>
              </>
            ) : null}
            <button
              type="button"
              className="button secondary"
              onClick={() => onRemoveUnit(unitIndex)}
              disabled={isSaving || mustKeepOneUnit}
              title={mustKeepOneUnit ? 'Naoruzanje mora imati bar jednu ciljnu jedinicu.' : 'Ukloni jedinicu iz nacrta'}
            >
              Ukloni
            </button>
          </div>
        ))}
      </div>

      {hasPersonnel ? (
        <p className={personnelSum >= sourcePersonnel ? 'form-message success' : 'form-message error'}>
          Rasporedjeno ljudi: {formatRoundedNumber(personnelSum)} / najmanje {formatRoundedNumber(sourcePersonnel)}
          {personnelSum > sourcePersonnel ? ` (+${formatRoundedNumber(personnelSum - sourcePersonnel)} novih regruta)` : ''}
        </p>
      ) : null}

      {stacks.length > 0 ? (
        <div className="army-conversion-table-wrap">
          <table className="army-conversion-table">
            <thead>
              <tr>
                <th>Naoruzanje</th>
                <th className="is-numeric">Ukupno</th>
                {units.map((unit, unitIndex) => (
                  <th key={`conversion-head-${unitIndex}`} className="is-numeric">
                    {formatArmyGroupName(unit.name?.trim() || nameSuggestions[unitIndex] || `Jedinica #${unitIndex + 1}`, 'unit')}
                  </th>
                ))}
                <th className="is-numeric" title="Ono sto ne stane u tablicu novih jedinica ide u Rezervu vojske">U Rezervu</th>
              </tr>
            </thead>
            <tbody>
              {stacks.map((stack) => {
                const summary = distributionSummary.find((item) => item.stackId === stack.id);
                const remainingQuantity = Number(summary?.remainingQuantity ?? 0);

                return (
                  <tr key={`conversion-stack-${stack.id}`}>
                    <td>
                      {stack.name} <span className="muted-text">(MOD {Number(stack.modernizationLevel ?? 0)}/3)</span>
                    </td>
                    <td className="is-numeric">{formatRoundedNumber(stack.quantity ?? 0)}</td>
                    {units.map((unit, unitIndex) => (
                      <td key={`conversion-cell-${stack.id}-${unitIndex}`} className="is-numeric">
                        <input
                          type="number"
                          min={0}
                          max={stack.quantity}
                          step={1}
                          value={unit.quantitiesByStackId?.[stack.id] ?? 0}
                          onChange={(event) => onQuantityChange(unitIndex, stack.id, event.target.value)}
                          disabled={isSaving}
                        />
                      </td>
                    ))}
                    <td className={remainingQuantity < 0 ? 'is-numeric form-message error' : remainingQuantity > 0 ? 'is-numeric army-conversion-reserve' : 'is-numeric form-message success'}>
                      {formatRoundedNumber(remainingQuantity)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted-text">Ova jedinica nema naoruzanje, pa nema ni raspodele.</p>
      )}
    </div>
  );
}

export default ArmyGroupConvertUnitsEditor;
