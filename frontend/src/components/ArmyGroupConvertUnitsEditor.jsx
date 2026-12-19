import { formatRoundedNumber } from '../utils/displayNumber';
import { formatArmyGroupName } from '../utils/armyGroupNameUi';
import { UNIT_TYPES } from '../../../shared/weapons/unitFormationPolicy.js';
import { DataTable, EmptyState, GameButton } from './ui';

function resolveReserveClass(remainingQuantity) {
  if (remainingQuantity < 0) return 'form-message error';
  return remainingQuantity > 0 ? 'army-conversion-reserve' : 'form-message success';
}

// Kolone raspodele: naoruzanje, ukupno, po jedna kolona za svaku novu jedinicu i ostatak koji ide u Rezervu.
function buildConversionColumns({ units, nameSuggestions, distributionSummary, isSaving, onQuantityChange }) {
  const remainingOf = (stack) => Number(distributionSummary.find((item) => item.stackId === stack.id)?.remainingQuantity ?? 0);
  return [
    {
      key: 'name',
      label: 'Naoružanje',
      render: (stack) => <>{stack.name} <span className="ui-muted">(MOD {Number(stack.modernizationLevel ?? 0)}/3)</span></>
    },
    { key: 'quantity', label: 'Ukupno', className: 'is-numeric', render: (stack) => formatRoundedNumber(stack.quantity ?? 0) },
    ...units.map((unit, unitIndex) => ({
      key: `conversion-unit-${unitIndex}`,
      label: formatArmyGroupName(unit.name?.trim() || nameSuggestions[unitIndex] || `Jedinica #${unitIndex + 1}`, 'unit'),
      className: 'is-numeric',
      render: (stack) => (
        <input
          type="number"
          min={0}
          max={stack.quantity}
          step={1}
          value={unit.quantitiesByStackId?.[stack.id] ?? 0}
          onChange={(event) => onQuantityChange(unitIndex, stack.id, event.target.value)}
          disabled={isSaving}
        />
      )
    })),
    {
      key: 'remaining',
      label: 'U Rezervu',
      title: 'Ono sto ne stane u tablicu novih jedinica ide u Rezervu vojske',
      className: 'is-numeric',
      cellClassName: (stack) => resolveReserveClass(remainingOf(stack)),
      render: (stack) => formatRoundedNumber(remainingOf(stack))
    }
  ];
}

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
        <GameButton variant="ghost" onClick={onAddUnit} disabled={isSaving}>
          Dodaj jedinicu
        </GameButton>
        <GameButton variant="ghost" onClick={onEvenDistribution} disabled={isSaving || units.length === 0} title="Ljudi na jednake dijelove, pa naoružanje do tablice svake jedinice">
          Ravnomerno rasporedi
        </GameButton>
        <GameButton variant="ghost" onClick={onCapacityDistribution} disabled={isSaving || units.length === 0} title="Zadrzi upisane ljude i tipove; naoružanje rasporedi do tablice">
          Rasporedi po tablici
        </GameButton>
      </div>

      <div className="army-conversion-units">
        {units.map((unit, unitIndex) => (
          <div className="army-conversion-unit" key={`conversion-unit-${unitIndex}`}>
            <label>
              Naziv nove jedinice #{unitIndex + 1} (prazno = po šablonu)
              <input
                type="text"
                className="army-group-name-input"
                value={unit.name}
                onChange={(event) => onUnitFieldChange(unitIndex, 'name', event.target.value)}
                placeholder={nameSuggestions[unitIndex] || 'Naziv po šablonu'}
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
            <GameButton onClick={() => onRemoveUnit(unitIndex)}
              disabled={isSaving || mustKeepOneUnit}
              title={mustKeepOneUnit ? 'Naoružanje mora imati bar jednu ciljnu jedinicu.' : 'Ukloni jedinicu iz nacrta'}
            >
              Ukloni
            </GameButton>
          </div>
        ))}
      </div>

      {hasPersonnel ? (
        <p className={personnelSum >= sourcePersonnel ? 'form-message success' : 'form-message error'}>
          Raspoređeno ljudi: {formatRoundedNumber(personnelSum)} / najmanje {formatRoundedNumber(sourcePersonnel)}
          {personnelSum > sourcePersonnel ? ` (+${formatRoundedNumber(personnelSum - sourcePersonnel)} novih regruta)` : ''}
        </p>
      ) : null}

      {stacks.length > 0 ? (
        <DataTable
          className="army-conversion-table"
          wrapClassName="army-conversion-table-wrap"
          label="Raspodjela naoružanja po novim jedinicama"
          columns={buildConversionColumns({ units, nameSuggestions, distributionSummary, isSaving, onQuantityChange })}
          rows={stacks}
          rowKey={(stack) => `conversion-stack-${stack.id}`}
        />
      ) : (
        <EmptyState title="Nema raspodjele" message="Ova jedinica nema naoružanje, pa nema ni raspodjele." />
      )}
    </div>
  );
}

export default ArmyGroupConvertUnitsEditor;
